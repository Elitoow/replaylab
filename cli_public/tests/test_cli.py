import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


CLI_DIR = Path(__file__).resolve().parents[1]


def invoke(*args):
    return subprocess.run(
        [sys.executable, "-m", "replaylab_cli", *map(str, args)],
        cwd=CLI_DIR,
        text=True,
        encoding="utf-8",
        errors="replace",
        capture_output=True,
        timeout=20,
    )


class ReplayLabCliTests(unittest.TestCase):
    def test_demo_profiles_write_compatible_reports_and_expected_comparison(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp) / "baseline"
            current = Path(tmp) / "current"
            compared = Path(tmp) / "comparison"
            self.assertEqual(invoke("demo", "--profile", "baseline", "--out", base).returncode, 0)
            self.assertEqual(invoke("demo", "--profile", "current", "--out", current).returncode, 0)

            baseline = json.loads((base / "run.json").read_text(encoding="utf-8"))
            latest = json.loads((current / "run.json").read_text(encoding="utf-8"))
            self.assertIn("cases", baseline)
            self.assertEqual(baseline["scope"], "synthetic")
            self.assertFalse(baseline["integration_validated"])
            self.assertTrue(all({"id", "status", "duration_s", "exit_code"} <= set(case) for case in baseline["cases"]))
            self.assertTrue(any(case["status"] == "failed" for case in baseline["cases"]))
            self.assertTrue(any(case["status"] == "timeout" for case in latest["cases"]))

            result = invoke("compare", "--baseline", base / "run.json", "--current", current / "run.json", "--out", compared)
            self.assertEqual(result.returncode, 0, result.stderr)
            report = json.loads((compared / "comparison.json").read_text(encoding="utf-8"))
            self.assertEqual(report["scope"], "synthetic")
            changes = {item["id"]: item["change"] for item in report["results"]}
            self.assertEqual(changes["demo-regression"], "regression")
            self.assertEqual(changes["demo-improvement"], "improved")
            self.assertEqual(changes["demo-slow"], "duration_changed")
            self.assertEqual(changes["demo-timeout"], "regression")
            self.assertEqual(changes["demo-added"], "added")
            self.assertEqual(changes["demo-removed"], "removed")
            self.assertEqual(report["summary"]["regressions"], 2)
            self.assertTrue((compared / "comparison.html").is_file())

    def test_demo_enforces_timeout_and_caps_captured_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "limited"
            result = invoke("demo", "--profile", "current", "--out", out, "--timeout", "0.8", "--max-output-bytes", "12")
            self.assertEqual(result.returncode, 0, result.stderr)
            report = json.loads((out / "run.json").read_text(encoding="utf-8"))
            timed = next(case for case in report["cases"] if case["id"] == "demo-timeout")
            noisy = next(case for case in report["cases"] if case["id"] == "demo-output")
            self.assertEqual(timed["status"], "timeout")
            self.assertTrue(noisy["output_truncated"])
            self.assertLessEqual(len((noisy["stdout"] + noisy["stderr"]).encode("utf-8")), 24)

    def test_compare_treats_imported_commands_as_data_and_escapes_html(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp) / "base.json"
            current = Path(tmp) / "current.json"
            out = Path(tmp) / "out"
            marker = Path(tmp) / "should-not-exist.txt"
            payload = {
                "cases": [{
                    "id": "<img src=x onerror=alert(1)>",
                    "status": "failed",
                    "duration_s": 0.1,
                    "exit_code": 1,
                    "stderr": f"<script>write('{marker}')</script>",
                    "command": f"create {marker}",
                }],
            }
            base.write_text(json.dumps(payload), encoding="utf-8")
            current.write_text(json.dumps(payload), encoding="utf-8")
            result = invoke("compare", "--baseline", base, "--current", current, "--out", out)
            self.assertEqual(result.returncode, 0, result.stderr)
            html = (out / "comparison.html").read_text(encoding="utf-8")
            data = json.loads((out / "comparison.json").read_text(encoding="utf-8"))
            self.assertIn("&lt;script&gt;", html)
            self.assertNotIn("<script>", html)
            self.assertFalse(marker.exists())
            self.assertNotIn("command", json.dumps(data))

    def test_compare_rejects_duplicate_ids_without_writing_outputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp) / "base.json"
            current = Path(tmp) / "current.json"
            out = Path(tmp) / "out"
            report = {"cases": [
                {"id": "same", "status": "passed"},
                {"id": "same", "status": "failed"},
            ]}
            base.write_text(json.dumps(report), encoding="utf-8")
            current.write_text(json.dumps({"cases": []}), encoding="utf-8")
            result = invoke("compare", "--baseline", base, "--current", current, "--out", out)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("duplicate", result.stderr.lower())
            self.assertFalse(out.exists())

    def test_small_timing_noise_is_not_reported_as_a_meaningful_change(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp) / "base.json"
            current = Path(tmp) / "current.json"
            out = Path(tmp) / "out"
            base.write_text(json.dumps({"cases": [{"id": "fast", "status": "passed", "duration_s": 0.01, "output_sha256": "a" * 64}]}), encoding="utf-8")
            current.write_text(json.dumps({"cases": [{"id": "fast", "status": "passed", "duration_s": 0.02, "output_sha256": "a" * 64}]}), encoding="utf-8")
            result = invoke("compare", "--baseline", base, "--current", current, "--out", out)
            self.assertEqual(result.returncode, 0, result.stderr)
            report = json.loads((out / "comparison.json").read_text(encoding="utf-8"))
            self.assertEqual(report["summary"]["duration_changes"], 0)
            self.assertEqual(report["summary"]["unchanged"], 1)

    def test_compare_rejects_duplicate_json_keys(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp) / "base.json"
            current = Path(tmp) / "current.json"
            out = Path(tmp) / "out"
            base.write_text('{"cases": [], "cases": []}', encoding="utf-8")
            current.write_text('{"cases": []}', encoding="utf-8")
            result = invoke("compare", "--baseline", base, "--current", current, "--out", out)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("duplicate JSON key", result.stderr)
            self.assertFalse(out.exists())


if __name__ == "__main__":
    unittest.main()
