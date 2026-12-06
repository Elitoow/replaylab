# Security and privacy

- Browser import is local-only. The UI does not send report files over the network, uses `textContent` for log rendering, and has no analytics or runtime external services.
- CSV export applies spreadsheet formula neutralization to text fields; CSV quoting and formula neutralization are separate steps. The prefix added for safety can change the exported textual value.
- The Python CLI uses only fixed bundled worker operations. Report JSON never chooses a command, module, executable or argument list.
- CLI child processes use a temporary working directory, timeout and bounded captured text. This is not an OS sandbox; there are no comprehensive CPU, memory, filesystem or network quotas.
- The comparison parser caps the input report at 5 MiB, case count at 5,000, and each captured text field at 128 KiB. Duplicate JSON keys, duplicate test IDs, invalid durations and malformed JSON are rejected.
- HTML reports escape case IDs, statuses and logs. Invalid output directories and existing output filenames are refused to avoid overwriting prior reports.
- Synthetic profiles have no vehicle, customer, credential, commercial or historical data.

The `scope: synthetic` field is a descriptive marker supplied in JSON, not a cryptographic authenticity claim. If a report is changed or supplied by another party, ReplayLab cannot prove its origin.
