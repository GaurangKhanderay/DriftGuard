# Release & Publishing Checklists (0.1.0)

## GitHub Release Checklist
- [ ] Ensure `main` is clean and CI passes (`pnpm typecheck && pnpm test && pnpm build`).
- [ ] Verify `packages/action/dist/index.js` is up to date and committed.
- [ ] Tag release: `git tag -a v0.1.0 -m "Release v0.1.0"` and push tag.
- [ ] Create GitHub Release from `v0.1.0` using `CHANGELOG.md` notes.

## npm Publishing Checklist (`driftguard-instructions`)
- [ ] Verify `pnpm --filter driftguard-instructions pack --pack-destination .driftguard-cache` contents (`dist/index.js`, `dist/index.d.ts`, `package.json`, `README.md`, `LICENSE`).
- [ ] Verify `packages/cli/package.json` has no `workspace:*` in `dependencies` (`@driftguard/core` is bundled).
- [ ] Run `npm login` and `pnpm --filter driftguard-instructions publish --access public --no-git-checks`.
- [ ] Verify `npm install -g driftguard-instructions && driftguard --version` in a clean directory.
