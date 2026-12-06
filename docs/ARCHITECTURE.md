# Architecture

ReplayLab D.03 keeps two independent user surfaces.

- **CLI:** Python standard library only. `demo` chooses one of two internal fixed profiles, starts the bundled worker with a fixed operation token, captures exit status/output/duration, enforces a timeout and clips each text stream. `compare` parses local report JSON as data, normalizes only documented fields, classifies changes, and writes JSON plus escaped HTML. No imported file selects a command.
- **Web:** Static ES modules from D.02. It imports P05.1 `tools[]` or P05.2 `cases[]` JSON through local file inputs, compares in browser memory, filters/inspects results, and exports JSON/CSV. It has no runtime library or external endpoint.

The CLI produces `cases[]` records accepted by the Web importer. The CLI's comparison JSON is a separate report format; the Web flow compares the two CLI `run.json` reports directly. The browser remains useful without Python or CLI-generated reports.

The UI counts a previously passing test that becomes failing, times out or disappears as a regression-risk; removed passing tests are labeled explicitly as removed. CLI comparison lists removal separately from functional status regression. Duration deltas appear in a separate UI field and do not increase the functional regression count.

## Build and hosting

The Web application is already static. The manual Pages workflow copies `web/` into `_site` and uploads that directory under a unique per-run artifact name. All document asset references are relative, and Chromium tests exercise `/replaylab/`. The CLI is not needed by Pages.
