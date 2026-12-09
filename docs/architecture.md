# Architecture

Driftguard is structured as a pnpm monorepo with three packages:

- `@driftguard/core` (`packages/core`): Discovery, remark AST Markdown parser, claim extraction, repository fact providers (Filesystem, Node, Make, Maven, Gradle, Python), rule engine (DG001–DG009), and Zod-validated configuration. Zero dependency on CLI or GitHub Action runtimes.
- `driftguard` (`packages/cli`): Commander-based CLI and 4 reporters (`pretty`, `json`, `sarif`, `github`).
- `@driftguard/action` (`packages/action`): Bundled Node 20 GitHub Action (`dist/index.js`) with annotations and optional SARIF output.
