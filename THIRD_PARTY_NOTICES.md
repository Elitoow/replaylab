# Third-party notices

ReplayLab does not vendor third-party runtime code or browser binaries. These notices cover the development-only Chromium automation dependencies recorded in `package-lock.json`; `npm ci` retrieves the packages and their full upstream license/notice files.

- `playwright@1.65.2` — Apache License 2.0. Copyright Microsoft Corporation. Its upstream `NOTICE` states that it contains code derived from Puppeteer, available under Apache-2.0. The npm package supplies its `LICENSE`, `NOTICE`, `ThirdPartyNotices.txt`, and sidecar bundle license files.
- `playwright-core@1.65.2` — Apache License 2.0. Copyright Microsoft Corporation. It supplies the same upstream `NOTICE` and its own `LICENSE` and `ThirdPartyNotices.txt`.

These packages are development dependencies only and are not included in the candidate archive. The application runtime uses browser platform APIs and makes no remote requests. The automated test workflow downloads Chromium through Playwright; that browser is a test tool and is not part of the application distribution. Preserve the notices included in each dependency if redistributing those packages or the test toolchain.

Upstream license texts and notices are available in the installed npm packages and in the package lock's resolved dependency graph. No other third-party runtime component or external asset was found in the candidate audit.
