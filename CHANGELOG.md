# Changelog

## [0.1.0] - 2026-12-09

### Added
- **Core Engine (`@driftguard/core`)**: Offline-first, deterministic static analyzer for AI coding agent instruction files (`AGENTS.md`, `CLAUDE.md`, `CLAUDE.local.md`, `.claude/rules/**/*.md`, `.cursor/rules/**/*.mdc`, `.cursorrules`, `.github/copilot-instructions.md`, `.github/instructions/**/*.instructions.md`, `GEMINI.md`, `SKILL.md`).
- **9 Detection Rules (`DG001`–`DG009`)**:
  - `DG001`: Missing repository paths
  - `DG002`: Unknown scripts / Make targets / Maven lifecycle phases
  - `DG003`: Wrong package manager
  - `DG004`: Runtime version mismatch (Node.js, Java, Python)
  - `DG005`: Cross-file command conflicts
  - `DG006`: Shadowed instruction files
  - `DG007`: Dead Cursor rule globs
  - `DG008`: Oversize instruction files
  - `DG009`: Broken relative Markdown links
- **Confidence Model**: Independent `confidence` (`error`, `warning`, `unverified`) alongside `severity` (`error`, `warn`, `info`).
- **CLI (`driftguard`)**: `driftguard check` with `pretty`, `json`, `sarif`, and `github` reporters, `--no-color`, `--config`, `--fail-on`, and `--cwd`.
- **GitHub Action (`@driftguard/action`)**: Bundled Node 20 Action with workflow annotations and optional SARIF output.
