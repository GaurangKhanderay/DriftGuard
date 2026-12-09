# Corpus Evaluation

## External Public GitHub Corpus (10 Repositories)

Evaluated via shallow clones (`--depth 1`) in read-only mode without executing repository code. (`continuedev/continue` was skipped due to clone size/time on 8 GB RAM Windows host.)

| Repository | Files Scanned | Errors | Warnings | Infos | Duration (ms) | Rules Triggered |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `vercel/ai` | 19 | 103 | 4 | 0 | 2466 | `DG001:94, DG002:9, DG003:3, DG008:1` |
| `modelcontextprotocol/typescript-sdk` | 9 | 17 | 1 | 0 | 1240 | `DG001:17, DG003:1` |
| `openai/openai-node` | 1 | 0 | 0 | 0 | 423 | None |
| `vitejs/vite` | 1 | 0 | 0 | 0 | 4085 | None |
| `fastapi/fastapi` | 1 | 0 | 1 | 0 | 100 | `DG008:1` |
| `spring-projects/spring-petclinic` | 0 | 0 | 0 | 0 | 19 | None |
| `pnpm/pnpm` | 17 | 39 | 3 | 0 | 5203 | `DG001:34, DG002:4, DG009:1, DG008:2, DG003:1` |
| `biomejs/biome` | 14 | 45 | 2 | 0 | 2004 | `DG001:43, DG002:2, DG003:2` |
| `anthropics/anthropic-sdk-typescript` | 1 | 9 | 1 | 0 | 456 | `DG008:1, DG001:9` |
| `honojs/hono` | 0 | 0 | 0 | 0 | 193 | None |

### False-Positive & Limitation Analysis
- **DG001 on illustrative examples**: Manual inspection of `anthropics/anthropic-sdk-typescript` (`CLAUDE.md:142-144`) showed `DG001` flagging `.changelog/` and `close-socket.md`, which are illustrative example paths in documentation rather than existing repo files.
- **No crashes**: All 10 repositories completed without crashes or hangs.

## Internal Fixture Corpus (10 Repositories)

All 10 internal fixtures passed as expected via `node corpus/evaluate.mjs`.
