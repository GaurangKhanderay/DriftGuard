# Driftguard

Deterministic, offline-first CLI and GitHub Action that validates AI coding agent instruction files (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/**/*.mdc`, `.github/copilot-instructions.md`, `GEMINI.md`, `SKILL.md`, and more) against the actual state of your repository.

## Why Driftguard?

AI coding agents rely on instruction files to understand how to build, test, lint, and navigate a repository. Over time, scripts are renamed, files are moved, and package managers change—causing silent agent failures. Driftguard catches this drift deterministically in CI without API keys or network calls.

## Quick Start

Requires **Node.js >= 20.0.0**.

```bash
npm install -g driftguard-instructions
driftguard check
```

## Features

- **Zero-config, offline-first**: No API keys, LLMs, or external services required.
- **9 built-in rules (DG001–DG009)**: Missing paths, unknown scripts/targets, package-manager mismatches, runtime version mismatches, cross-file conflicts, shadowed files, dead Cursor globs, oversize files, and broken Markdown links.
- **Monorepo-aware**: Scopes `package.json` scripts and `Makefile` targets to their directory.
- **Multiple output formats**: `pretty`, `json`, `sarif`, and `github` workflow annotations.
- **GitHub Action**: Ready-to-use bundled Node 20 Action (`packages/action`).

## CLI Usage

```bash
driftguard check
driftguard check --format pretty
driftguard check --format json
driftguard check --format sarif
driftguard check --no-color
driftguard check --config .driftguard.yml
driftguard check --fail-on error
driftguard --version
driftguard --help
```

Exit codes:
- `0`: No findings at or above `failOn`.
- `1`: Findings at or above `failOn`.
- `2`: Usage, configuration, or internal error.

## Rule Catalog

| Rule | Name | Default | Description |
| :--- | :--- | :--- | :--- |
| `DG001` | `missing-path` | `error` | Referenced file or directory does not exist |
| `DG002` | `unknown-script` | `error` | Undefined npm/pnpm/yarn/bun script, Make target, or Maven phase |
| `DG003` | `wrong-package-manager` | `warn` | Command uses a different package manager than configured |
| `DG004` | `version-mismatch` | `warn` | Stated Node/Java/Python version conflicts with repo config |
| `DG005` | `cross-file-conflict` | `warn` | Conflicting commands for equivalent purposes across files |
| `DG006` | `shadowed-file` | `info` | Legacy/modern instruction file combination (e.g. `.cursorrules` + `.cursor/rules/*.mdc`) |
| `DG007` | `dead-glob` | `warn` | Cursor rule glob matches zero repository files |
| `DG008` | `oversize` | `warn` | Instruction file exceeds line or byte limit |
| `DG009` | `broken-link` | `error` | Relative Markdown link target does not exist |

## Configuration

Create `.driftguard.yml` at your repository root:

```yaml
files:
  include:
    - AGENTS.md
    - CLAUDE.md
    - .cursor/rules/**
  exclude:
    - docs/archive/**

rules:
  DG001:
    severity: error
  DG008:
    severity: warn
    maxLines: 200

failOn: error
```

Inline suppression:

```markdown
<!-- driftguard-ignore DG001 -->
```

## Documentation

- [Architecture](docs/architecture.md)
- [Rules](docs/rules.md)
- [Configuration](docs/configuration.md)
- [GitHub Action](docs/github-action.md)
- [Contributing](docs/contributing.md)
- [Limitations](docs/limitations.md)
- [Security](SECURITY.md)

## Verification Status

- **Verified locally (Windows, Node.js)**: `pnpm typecheck`, 35 Vitest tests, `pnpm build`, `pnpm pack`, clean consumer `npm install` + `npx driftguard check`, and 10 external public GitHub repository evaluations.
- **Not yet verified on hosted runners**: GitHub-hosted Action execution and Linux/macOS CI runs have not yet been executed on GitHub Actions.

## License

MIT
