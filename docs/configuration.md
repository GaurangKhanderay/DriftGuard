# Configuration

Driftguard reads `.driftguard.yml` or `.driftguard.yaml` from the repository root (or the path passed via `--config`).

- `files.include` / `files.exclude`: Glob patterns for instruction files.
- `rules.<ID>`: Set to `'off'` or `{ severity: 'error' | 'warn' | 'info' | 'off', ... }`.
- `failOn`: Minimum severity (`error`, `warn`, `info`, `none`) that causes exit code `1`.
