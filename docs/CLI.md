# ReplayLab CLI

## Purpose

The D.03 CLI is a new small implementation. It is independent of the recovered P05.1/P05.2 executors and all historical ZIPs. It runs only bundled synthetic worker operations.

## Commands

Run from the repository root with Python 3.10+:

```sh
python -m cli_public.replaylab_cli demo --profile baseline --out examples/release-demo-v0.1.0/baseline
python -m cli_public.replaylab_cli demo --profile current --out examples/release-demo-v0.1.0/current
python -m cli_public.replaylab_cli compare --baseline examples/release-demo-v0.1.0/baseline/run.json --current examples/release-demo-v0.1.0/current/run.json --out examples/release-demo-v0.1.0/comparison
```

Each `demo` command writes `run.json` and escaped `run.html`. The profiles exercise pass, controlled failure, pass-to-fail regression, fail-to-pass improvement, a duration shift, timeout, a removed case, an added case and capped output. The generated JSON contains actual child-process exit codes, measured wall-clock durations, captured outputs and output hashes. All worker code and inputs are synthetic and fixed in the CLI; JSON reports never define a subprocess command.

`compare` accepts JSON with either P05.1 `tools[]` or P05.2 `cases[]`, with bounded size and per-log limits. It ignores unknown fields such as a `command` key, rejects duplicate JSON object keys and duplicate IDs, and writes `comparison.json` plus escaped `comparison.html`. The JSON distinguishes functional regressions from removed tests and duration changes. Absolute duration differences below 200 ms are left in `unchanged` to reduce process-startup noise. This threshold is a demonstration policy, not a performance benchmark. The `scope` marker is declarative JSON metadata, not a signature or proof of file origin.

## Safety boundary

The CLI starts a known Python worker file with one operation from an internal allowlist. Each process receives a temporary current directory and timeout; stdout/stderr are captured with a per-stream byte cap. These controls do not provide a complete sandbox, OS resource quota or protection from malicious changes to the CLI installation itself. Do not modify a report to run commands; the CLI has no such feature.

The comparison command treats reports as untrusted data and escapes HTML output. It does not execute report contents. Generated duration and status results are synthetic examples, not project validation.
