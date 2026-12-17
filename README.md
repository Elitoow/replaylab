# ReplayLab

A local-first regression testing, execution reporting and comparison toolkit for software and game development.

ReplayLab has two independent parts: a small Python CLI that runs only fixed synthetic demonstrations, and a browser playground that imports local JSON reports. Imported reports are data only; neither interface executes commands from a report.

All included cases and values are synthetic. They demonstrate a pass, controlled failure, regression, improvement, timeout, duration variation, added test and removed test. They are not results from a real project or engineering system.

![ReplayLab CLI-to-Web desktop run](docs/assets/replaylab-d03-cli-desktop.png)

![ReplayLab CLI-to-Web mobile run](docs/assets/replaylab-d03-cli-mobile.png)

## Quick start

Requires Python 3.10+ for the standard-library-only CLI, and Node.js 22 or 24 plus Chromium for the full test suite.

From the repository root, generate the reproducible demonstration reports:

```sh
python -m cli_public.replaylab_cli demo --profile baseline --out examples/release-demo-v0.1.0/baseline
python -m cli_public.replaylab_cli demo --profile current --out examples/release-demo-v0.1.0/current
python -m cli_public.replaylab_cli compare \
  --baseline examples/release-demo-v0.1.0/baseline/run.json \
  --current examples/release-demo-v0.1.0/current/run.json \
  --out examples/release-demo-v0.1.0/comparison
```

The `baseline` and `current` JSON outputs use the P05.2-compatible `cases[]` report shape. The CLI comparison reports `regression`, `improved`, `added`, `removed`, `duration_changed`, and `unchanged` separately. Timing differences below 200 ms are treated as run-to-run noise. A duration change alone is never a functional regression.

Open the browser playground locally:

```sh
python -m http.server 8877 --bind 127.0.0.1 --directory web
```

Visit `http://127.0.0.1:8877/`, then import `run.json` from the baseline and current folders. The app works under `/replaylab/` and does not send imported files to a server.

A pre-generated CLI demonstration is available in [`examples/release-demo-v0.1.0`](examples/release-demo-v0.1.0/README.md).

## CLI behavior and limits

- `demo` offers two bundled profiles only. Each worker operation is selected from a fixed internal allowlist; no suite file or imported report supplies a command.
- Each child process gets a temporary working directory, a timeout, and bounded stdout/stderr fields. This is process and directory separation, not an OS security sandbox.
- `compare` reads local JSON as untrusted data, rejects malformed or duplicate-key JSON, duplicate IDs, invalid durations and oversized files/logs, then writes JSON and escaped HTML.
- The web playground imports P05.1 `tools[]` and P05.2 `cases[]` reports, compares statuses, shows timing deltas separately, filters and inspects logs, and exports JSON/CSV. CSV text is neutralized for spreadsheet formulas; that changes the exported representation for safety.
- The web application does not run the CLI. It is useful independently of Python and the historical materials.

See [`docs/CLI.md`](docs/CLI.md), [`docs/FORMAT.md`](docs/FORMAT.md), [`docs/SECURITY.md`](docs/SECURITY.md), and [`docs/PROVENANCE.md`](docs/PROVENANCE.md).

## Tests and CI

```sh
npm ci
npx playwright install chromium
npm test
```

`npm test` runs the preserved D.02 Node/Chromium suite, the CLI-to-Web Chromium integration flow, and Python CLI tests. CI is prepared for Windows and Linux with Node 22/24 and Python 3.12. GitHub Pages deployment is a separate manual `workflow_dispatch` workflow.

## Provenance and license

ReplayLab was developed under the owner's direction with AI assistance. The independent fixed-suite CLI and synthetic fixtures are new work; the browser playground carries forward the private D.02 implementation. The four historical ZIPs, recovered P05 CLI, private test outputs, and P05.2 Windows patch are excluded.

The owner authorized MIT for the original ReplayLab code and synthetic resources in this candidate. The included `LICENSE` applies to that authorized project material. Playwright and playwright-core are development-only dependencies under Apache-2.0; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). No third-party runtime library, remote asset, telemetry, or external data service is bundled.

The CLI demonstrations are computational tests only. They do not establish real-project correctness, engineering accuracy, or `integration_validated` for historical suites.

## Project History

- **Public release:** repository created 2026-12-06.
- **Lineage:** Original development dates are not verified; the repository creation date is the only verified date.
- **Last verified push:** 2026-12-16. Status: v0.1.0-experimental.
- **Development and AI assistance:** Most code was generated with AI coding assistants (including Codex, ChatGPT and Claude) under the owner's direction; some parts were written by the owner. Line-by-line authorship is not claimed. Owner's contribution: requirements, technical direction, domain knowledge, testing, quality evaluation, integration and decisions.
