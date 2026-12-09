# DG001 Precision Audit

## Root Cause
In `packages/core/src/extraction/index.ts`, `looksLikeRepoPath` classified any inline code span containing a `/` or a known file extension as a repository path without inspecting the surrounding prose context. As a result, illustrative examples (e.g., `.changelog/`, `close-socket.md` in `anthropics/anthropic-sdk-typescript`) and negative/optional instructions were extracted as `medium` confidence paths and flagged by `DG001`.

## Fix Implemented
- Added `isIllustrativeContext(context)` in `packages/core/src/extraction/index.ts` checking for explicit illustrative, hypothetical, optional, or negative phrasing (`e.g.`, `for example`, `such as`, `placeholder`, `hypothetical`, `do not create`, `if it exists`, `optional`, `will be created`, `creates a new`).
- When `isIllustrativeContext` matches, the extracted path claim is downgraded to `confidence: 'low'`, which `DG001` skips conservatively while preserving all genuine `high` and `medium` confidence path findings.

## Verification
- Added `packages/core/src/__tests__/dg001-precision.test.ts` (4 tests covering genuine missing paths/dirs, illustrative examples, negative/optional instructions, and genuine missing paths with conditional/table/list phrasing).
- Full test suite: `pnpm test` passed (**6 test files, 34 tests**).
- Full build & typecheck: `pnpm typecheck` and `pnpm build` passed.
- External re-evaluation (`anthropics/anthropic-sdk-typescript`): `total=10, DG001=9` (unchanged from before; `.changelog/` and `close-socket.md` appeared without explicit `ILLUSTRATIVE_CONTEXT_REGEX` keywords).
