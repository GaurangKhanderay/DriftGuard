# Driftguard Agent Instructions

- Package manager: `pnpm` (workspaces).
- Build all packages: `pnpm build`
- Typecheck all packages: `pnpm typecheck`
- Run tests: `pnpm test`
- Core engine lives in `packages/core/src/engine.ts`.
- CLI entry point lives in `packages/cli/src/index.ts`.
- GitHub Action entry point lives in `packages/action/src/main.ts`.
