"""ReplayLab's independent, fixed-suite demonstration CLI."""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import math
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

from . import __version__

MAX_REPORT_BYTES = 5 * 1024 * 1024
MAX_CASES = 5000
MAX_LOG_BYTES = 128 * 1024
MIN_DURATION_DELTA_SECONDS = 0.20

PROFILES = {
    "baseline": [
        ("demo-stable", "pass"),
        ("demo-controlled-failure", "fail"),
        ("demo-regression", "pass"),
        ("demo-improvement", "fail"),
        ("demo-slow", "slow-short"),
        ("demo-timeout", "pass"),
        ("demo-removed", "pass"),
        ("demo-output", "output"),
    ],
    "current": [
        ("demo-stable", "pass"),
        ("demo-controlled-failure", "fail"),
        ("demo-regression", "fail"),
        ("demo-improvement", "pass"),
        ("demo-slow", "slow-long"),
        ("demo-timeout", "timeout"),
        ("demo-added", "pass"),
        ("demo-output", "output"),
    ],
}


def _decode_limited(data: bytes, limit: int) -> tuple[str, bool]:
    clipped = data[:limit]
    return clipped.decode("utf-8", errors="ignore"), len(data) > limit


def _run_case(case_id: str, operation: str, timeout_s: float, max_output_bytes: int) -> dict[str, Any]:
    worker = Path(__file__).with_name("worker.py")
    with tempfile.TemporaryDirectory(prefix="replaylab-demo-") as workdir:
        started = time.perf_counter()
        process = subprocess.Popen(
            [sys.executable, str(worker), operation],
            cwd=workdir,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        timed_out = False
        try:
            stdout_bytes, stderr_bytes = process.communicate(timeout=timeout_s)
        except subprocess.TimeoutExpired:
            timed_out = True
            process.kill()
            stdout_bytes, stderr_bytes = process.communicate()
        duration = time.perf_counter() - started

    stdout, stdout_truncated = _decode_limited(stdout_bytes or b"", max_output_bytes)
    stderr, stderr_truncated = _decode_limited(stderr_bytes or b"", max_output_bytes)
    status = "timeout" if timed_out else ("passed" if process.returncode == 0 else "failed")
    record: dict[str, Any] = {
        "id": case_id,
        "status": status,
        "duration_s": round(duration, 6),
        "exit_code": None if timed_out else process.returncode,
        "scope": "synthetic",
        "stdout": stdout,
        "stderr": stderr,
        "output_truncated": stdout_truncated or stderr_truncated,
    }
    output = (stdout_bytes or b"") + (stderr_bytes or b"")
    record["output_sha256"] = hashlib.sha256(output).hexdigest()
    return record


def _render_run_html(report: dict[str, Any]) -> str:
    rows = []
    for case in report["cases"]:
        rows.append(
            "<tr><td>{}</td><td>{}</td><td>{:.6f}</td><td>{}</td><td><pre>{}</pre></td></tr>".format(
                html.escape(case["id"]),
                html.escape(case["status"]),
                case["duration_s"],
                html.escape(str(case["exit_code"])),
                html.escape((case["stdout"] + case["stderr"])[:4096]),
            )
        )
    return (
        "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        "<title>ReplayLab synthetic run</title><style>body{font:15px system-ui;margin:2rem;color:#17212b}"
        "table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd5df;padding:.55rem;text-align:left}"
        "pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>ReplayLab synthetic run</h1>"
        "<p>Demonstration data only; not a real project execution.</p><table><thead><tr>"
        "<th>Case</th><th>Status</th><th>Duration (s)</th><th>Exit</th><th>Output</th></tr></thead><tbody>"
        + "".join(rows)
        + "</tbody></table></html>"
    )


def _write_outputs(out: Path, files: dict[str, bytes]) -> None:
    out.mkdir(parents=True, exist_ok=True)
    targets = [out / name for name in files]
    existing = [str(path) for path in targets if path.exists()]
    if existing:
        raise ValueError("refusing to overwrite existing output: " + ", ".join(existing))
    written: list[Path] = []
    try:
        for path, data in zip(targets, files.values(), strict=True):
            with path.open("xb") as stream:
                stream.write(data)
            written.append(path)
    except OSError:
        for path in written:
            path.unlink(missing_ok=True)
        raise


def _run_demo(args: argparse.Namespace) -> int:
    if not (0.02 <= args.timeout <= 5.0):
        raise ValueError("--timeout must be between 0.02 and 5 seconds")
    if not (1 <= args.max_output_bytes <= 65536):
        raise ValueError("--max-output-bytes must be between 1 and 65536")
    cases = [_run_case(case_id, operation, args.timeout, args.max_output_bytes) for case_id, operation in PROFILES[args.profile]]
    report = {
        "version": __version__,
        "profile": args.profile,
        "scope": "synthetic",
        "integration_validated": False,
        "local_real_requested": False,
        "status": "attention" if any(case["status"] != "passed" for case in cases) else "passed",
        "cases": cases,
    }
    json_bytes = (json.dumps(report, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    html_bytes = _render_run_html(report).encode("utf-8")
    _write_outputs(args.out, {"run.json": json_bytes, "run.html": html_bytes})
    print(f"Wrote {len(cases)} synthetic cases to {args.out}")
    return 0


def _unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def _load_report(path: Path) -> tuple[dict[str, dict[str, Any]], bool]:
    if path.stat().st_size > MAX_REPORT_BYTES:
        raise ValueError(f"report exceeds {MAX_REPORT_BYTES} bytes: {path.name}")
    raw = path.read_bytes()
    if len(raw) > MAX_REPORT_BYTES:
        raise ValueError(f"report exceeds {MAX_REPORT_BYTES} bytes: {path.name}")
    try:
        data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=_unique_object)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError(f"invalid UTF-8 JSON in {path.name}: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError(f"report root must be an object: {path.name}")
    records = data.get("cases", data.get("tools"))
    if not isinstance(records, list) or len(records) > MAX_CASES:
        raise ValueError(f"report must contain a bounded cases[] or tools[] array: {path.name}")
    normalized: dict[str, dict[str, Any]] = {}
    for record in records:
        if not isinstance(record, dict):
            raise ValueError("each report item must be an object")
        case_id = record.get("id")
        status = record.get("status")
        if not isinstance(case_id, str) or not case_id.strip() or len(case_id) > 256:
            raise ValueError("each report item needs a non-empty id no longer than 256 characters")
        if case_id in normalized:
            raise ValueError(f"duplicate test id: {case_id}")
        if not isinstance(status, str) or not status or len(status) > 64:
            raise ValueError(f"invalid status for test id: {case_id}")
        duration = record.get("duration_s")
        if duration is not None and (isinstance(duration, bool) or not isinstance(duration, (int, float)) or not math.isfinite(duration) or duration < 0):
            raise ValueError(f"invalid duration for test id: {case_id}")
        stdout = record.get("stdout", "")
        stderr = record.get("stderr", "")
        if not isinstance(stdout, str) or not isinstance(stderr, str):
            raise ValueError(f"output must be text for test id: {case_id}")
        if len(stdout.encode("utf-8")) > MAX_LOG_BYTES or len(stderr.encode("utf-8")) > MAX_LOG_BYTES:
            raise ValueError(f"output exceeds per-field limit for test id: {case_id}")
        normalized[case_id] = {
            "id": case_id,
            "status": status,
            "duration_s": duration,
            "exit_code": record.get("exit_code") if isinstance(record.get("exit_code"), int) else None,
            "stdout": stdout,
            "stderr": stderr,
            "output_sha256": record.get("output_sha256") if isinstance(record.get("output_sha256"), str) else None,
        }
    return normalized, data.get("scope") == "synthetic"


def _classify(old: dict[str, Any] | None, new: dict[str, Any] | None) -> str:
    if old is None:
        return "added"
    if new is None:
        return "removed"
    if old["status"] == "passed" and new["status"] != "passed":
        return "regression"
    if old["status"] != "passed" and new["status"] == "passed":
        return "improved"
    if old["status"] != new["status"]:
        return "status_changed"
    if old["duration_s"] is not None and new["duration_s"] is not None and abs(new["duration_s"] - old["duration_s"]) >= MIN_DURATION_DELTA_SECONDS:
        return "duration_changed"
    if old["output_sha256"] and new["output_sha256"] and old["output_sha256"] != new["output_sha256"]:
        return "output_changed"
    return "unchanged"


def _render_comparison_html(report: dict[str, Any]) -> str:
    rows = []
    for item in report["results"]:
        old = item.get("baseline") or {}
        new = item.get("current") or {}
        detail = "\n".join(part for part in (old.get("stdout", ""), old.get("stderr", ""), new.get("stdout", ""), new.get("stderr", "")) if part)
        rows.append(
            "<tr><td>{}</td><td>{}</td><td>{}</td><td><pre>{}</pre></td></tr>".format(
                html.escape(item["id"]),
                html.escape(str(old.get("status", "—"))),
                html.escape(item["change"]),
                html.escape(detail[:4096]),
            )
        )
    provenance = "Synthetic demonstration inputs; no real project execution is implied." if report["scope"] == "synthetic" else "Local report data only; no imported command or content was executed."
    return (
        "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        "<title>ReplayLab comparison</title><style>body{font:15px system-ui;margin:2rem;color:#17212b}"
        "table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd5df;padding:.55rem;text-align:left}"
        "pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>ReplayLab comparison</h1>"
        f"<p>{html.escape(provenance)} Duration changes are not functional regressions.</p>"
        "<table><thead><tr><th>Test</th><th>Baseline</th><th>Change</th><th>Recorded output</th></tr></thead><tbody>"
        + "".join(rows)
        + "</tbody></table></html>"
    )


def _compare(args: argparse.Namespace) -> int:
    baseline, baseline_synthetic = _load_report(args.baseline)
    current, current_synthetic = _load_report(args.current)
    results = []
    for case_id in sorted(set(baseline) | set(current)):
        old = baseline.get(case_id)
        new = current.get(case_id)
        results.append({"id": case_id, "change": _classify(old, new), "baseline": old, "current": new})
    categories = {
        "regressions": "regression",
        "improvements": "improved",
        "added": "added",
        "removed": "removed",
        "duration_changes": "duration_changed",
        "status_changes": "status_changed",
        "output_changes": "output_changed",
        "unchanged": "unchanged",
    }
    summary = {key: sum(item["change"] == value for item in results) for key, value in categories.items()}
    report = {"version": __version__, "scope": "synthetic" if baseline_synthetic and current_synthetic else "comparison-of-local-report-files", "integration_validated": False, "local_real_requested": False, "summary": summary, "results": results}
    json_bytes = (json.dumps(report, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    html_bytes = _render_comparison_html(report).encode("utf-8")
    _write_outputs(args.out, {"comparison.json": json_bytes, "comparison.html": html_bytes})
    print(f"Compared {len(results)} test identifiers; functional regressions: {summary['regressions']}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="replaylab", description="Local-first regression demo and report comparison")
    sub = parser.add_subparsers(dest="command", required=True)
    demo = sub.add_parser("demo", help="run one fixed synthetic profile; imported files cannot choose commands")
    demo.add_argument("--profile", choices=sorted(PROFILES), required=True)
    demo.add_argument("--out", type=Path, required=True)
    demo.add_argument("--timeout", type=float, default=0.75)
    demo.add_argument("--max-output-bytes", type=int, default=65536)
    demo.set_defaults(handler=_run_demo)
    compare = sub.add_parser("compare", help="compare two local report JSON files without executing them")
    compare.add_argument("--baseline", type=Path, required=True)
    compare.add_argument("--current", type=Path, required=True)
    compare.add_argument("--out", type=Path, required=True)
    compare.set_defaults(handler=_compare)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.handler(args)
    except (OSError, ValueError) as exc:
        print(f"replaylab: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
