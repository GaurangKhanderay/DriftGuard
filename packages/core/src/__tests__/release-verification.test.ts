import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runScan } from '../engine.js';

const tempDirs: string[] = [];

async function makeTempRepo(files: Record<string, string>): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'driftguard-rel-'));
  tempDirs.push(dir);
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content, 'utf8');
  }
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Release Verification Tests', () => {
  it('DG004: detects Node.js version mismatch against .nvmrc', async () => {
    const repo = await makeTempRepo({
      '.nvmrc': '20\n',
      'AGENTS.md': 'Requires `Node 18`.\n',
    });
    const res = await runScan(repo);
    expect(res.findings.some((f) => f.ruleId === 'DG004')).toBe(true);
  });

  it('DG006: flags .cursorrules alongside .cursor/rules/*.mdc, not alone', async () => {
    const alone = await makeTempRepo({
      '.cursorrules': 'Use TypeScript.\n',
    });
    expect((await runScan(alone)).findings).toHaveLength(0);

    const both = await makeTempRepo({
      '.cursorrules': 'Use TypeScript.\n',
      '.cursor/rules/ts.mdc': '---\nalwaysApply: true\n---\nUse strict TS.\n',
    });
    const res = await runScan(both);
    expect(res.findings.some((f) => f.ruleId === 'DG006')).toBe(true);
  });

  it('DG008: respects maxLines boundary', async () => {
    const repo = await makeTempRepo({
      'AGENTS.md': 'line1\nline2\nline3',
    });
    const ok = await runScan(repo, {
      config: {
        files: { include: [], exclude: [] },
        rules: { DG008: { severity: 'warn', maxLines: 3 } },
        failOn: 'error',
        maxFileSizeBytes: 1024 * 1024,
      },
    });
    expect(ok.findings).toHaveLength(0);

    const over = await runScan(repo, {
      config: {
        files: { include: [], exclude: [] },
        rules: { DG008: { severity: 'warn', maxLines: 2 } },
        failOn: 'error',
        maxFileSizeBytes: 1024 * 1024,
      },
    });
    expect(over.findings.some((f) => f.ruleId === 'DG008')).toBe(true);
  });

  it('Determinism: repeated scans produce identical findings', async () => {
    const repo = await makeTempRepo({
      'package.json': '{"name":"det","scripts":{"test":"vitest"}}',
      'AGENTS.md': 'Run `npm run missing` and edit `src/missing.ts`.\n',
    });
    const r1 = await runScan(repo);
    const r2 = await runScan(repo);
    expect(r1.findings).toEqual(r2.findings);
  });
});
