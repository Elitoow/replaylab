# Testing

## Local setup

```sh
npm ci
npx playwright install chromium
npm test
```

`npm test` runs:

- the D.02 Node regressions and Chromium browser flow;
- the D.03 CLI-to-Web Chromium integration with reports created by the actual CLI;
- Python standard-library tests for profiles, timeout, output caps, comparison classes, duplicate IDs/keys, malformed inputs, HTML injection data and overwrite protection.

The browser tests verify imported local files, search/filter/log display, actual downloaded CSV/JSON bytes, formula neutralization, responsive layout, `/replaylab/`, no external requests, and no browser console/page errors. The integration flow also exports the files after importing CLI-generated reports and saves real desktop/mobile screenshots.

CI is configured for Windows and Ubuntu, Node 22/24 and Python 3.12. CI has not been executed on GitHub in this candidate-preparation phase. The Pages workflow is manual-only and was not triggered.
