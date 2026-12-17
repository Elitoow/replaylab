# Provenance and license boundary

The owner confirms that ReplayLab was developed under their direction and authorizes redistribution of own synthetic fixtures/resources with established provenance and MIT licensing for authorized original code. Development included AI assistance. The new fixed-profile CLI, its tests and worker were prepared independently; they do not copy the P05.1/P05.2 executor sources or the P05.2 UTF-8 engineering patch. The `cases[]` compatibility is a data-format contract only.

The Web playground is carried forward from isolated private D.02 work. The four historical ZIPs, their private test outputs, recovered P05 CLI and the private UTF-8 patch are not part of this candidate.

The CLI uses the Python standard library. The browser app has no third-party runtime dependency, remote asset, telemetry or external data service. Playwright and playwright-core are development-only dependencies for automated Chromium tests; both are Apache-2.0 and retain upstream copyright/notices. Their packages are installed from npm and are not vendored in this candidate. See `THIRD_PARTY_NOTICES.md` and `package-lock.json`.

`LICENSE` contains the MIT license authorized for the own ReplayLab materials in this exact candidate. It does not apply to the historical ZIPs, recovered private CLI, third-party packages, or content outside this repository. Third-party license obligations remain with their respective components.

The demonstration reports are actual outputs from synthetic worker processes. Their content is fictional and does not establish `integration_validated` for historical or real project suites.

## Project History

- **Public release:** repository created 2026-12-06.
- **Lineage:** Original development dates are not verified; the repository creation date is the only verified date.
- **Last verified push:** 2026-12-16. Status: v0.1.0-experimental.
- **Development and AI assistance:** Most code was generated with AI coding assistants (including Codex, ChatGPT and Claude) under the owner's direction; some parts were written by the owner. Line-by-line authorship is not claimed. Owner's contribution: requirements, technical direction, domain knowledge, testing, quality evaluation, integration and decisions.
