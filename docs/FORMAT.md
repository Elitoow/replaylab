# Data formats

## CLI run report

Each `run.json` uses the P05.2-compatible `cases[]` envelope:

- top-level `version`, `profile`, `scope: "synthetic"`, `integration_validated: false`, `local_real_requested: false`, `status`, `cases`;
- each case has `id`, `status`, `duration_s`, `exit_code`, `scope`, `stdout`, `stderr`, `output_truncated`, and `output_sha256`.

`duration_s` is measured with a monotonic process timer. A timeout has `status: "timeout"` and `exit_code: null`. A nonzero worker exit is `failed`. These fields describe the fixed demonstration child processes only.

## CLI comparison report

`comparison.json` contains `scope`, summary counts (`regressions`, `improvements`, `added`, `removed`, `duration_changes`, `status_changes`, `output_changes`, `unchanged`) and a `results[]` array with baseline/current records and a classification. A duration shift is significant only at an absolute difference of at least 0.20 seconds. Lower variation is reported as unchanged. This threshold is not a benchmark criterion.

The Web importer accepts reports with P05.1 `tools[]` or P05.2 `cases[]`, requiring unique IDs and supported statuses. See its implementation limits in `docs/TESTING.md`.
