#!/usr/bin/env node
/**
 * Corpus evaluation runner for Driftguard.
 * Usage: node corpus/evaluate.mjs <dir1> [dir2 ...]
 */
import path from 'node:path';
import { runScan } from '../packages/core/dist/index.js';

const targets = process.argv.slice(2);
if (targets.length === 0) {
  console.error('Usage: node corpus/evaluate.mjs <repo-dir> [...]');
  process.exit(2);
}

for (const target of targets) {
  const abs = path.resolve(target);
  const res = await runScan(abs);
  console.log(
    JSON.stringify({
      repo: abs,
      filesScanned: res.summary.filesScanned,
      claimsExtracted: res.summary.claimsExtracted,
      errors: res.summary.errors,
      warnings: res.summary.warnings,
      infos: res.summary.infos,
      durationMs: res.summary.durationMs,
    })
  );
}
