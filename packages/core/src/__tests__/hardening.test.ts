import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../config.js';
import { runScan } from '../engine.js';

const tempDirs: string[] = [];

async function makeTempRepo(files: Record<string, string>): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'driftguard-test-'));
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

describe('Hardening, Regression & Security Tests', () => {
  it('DG009: handles URL-encoded relative Markdown links without false positives', async () => {
    const repo = await makeTempRepo({
      'docs/my guide.md': '# Guide\n',
      'AGENTS.md': 'See [Guide](docs/my%20guide.md#section).\n',
    });
    const res = await runScan(repo);
    expect(res.findings).toHaveLength(0);
  });

  it('DG009: flags path traversal links pointing outside repo root', async () => {
    const repo = await makeTempRepo({
      'AGENTS.md': 'See [Secret](../../etc/passwd).\n',
    });
    const res = await runScan(repo);
    expect(res.findings.some((f) => f.ruleId === 'DG009' && f.confidence === 'error')).toBe(true);
  });

  it('DG007: strips leading slash from Cursor globs', async () => {
    const repo = await makeTempRepo({
      'src/app.ts': 'export const x = 1;\n',
      '.cursor/rules/ts.mdc': '---\nglobs: ["/src/**/*.ts"]\n---\n# TS\n',
    });
    const res = await runScan(repo);
    expect(res.findings).toHaveLength(0);
  });

  it('DG003: does not false-positive when multiple lockfiles exist without packageManager', async () => {
    const repo = await makeTempRepo({
      'package.json': '{"name":"multi-lock","scripts":{"test":"vitest"}}',
      'package-lock.json': '{}',
      'pnpm-lock.yaml': 'lockfileVersion: 9.0',
      'AGENTS.md': 'Run `npm test`.\n',
    });
    const res = await runScan(repo);
    expect(res.findings.some((f) => f.ruleId === 'DG003')).toBe(false);
  });

  it('Suppressions: respects inline next-line and file-level suppressions', async () => {
    const repo = await makeTempRepo({
      'AGENTS.md': [
        '<!-- driftguard-ignore-file DG008 -->',
        '<!-- driftguard-ignore DG001 -->',
        'Edit `src/missing.ts`.',
        'Line 4',
        'Line 5',
      ].join('\n'),
    });
    const res = await runScan(repo, {
      config: {
        files: { include: [], exclude: [] },
        rules: { DG008: { severity: 'warn', maxLines: 2 } },
        failOn: 'error',
        maxFileSizeBytes: 1024 * 1024,
      },
    });
    expect(res.findings).toHaveLength(0);
    expect(res.suppressedFindings.length).toBe(2);
  });

  it('Config: throws clear error on invalid YAML or schema', async () => {
    const repo = await makeTempRepo({
      '.driftguard.yml': 'failOn: invalid_level\n',
    });
    await expect(loadConfig(repo)).rejects.toThrow(/Invalid configuration/);
  });

  it('Confidence: every finding has a valid confidence level', async () => {
    const repo = await makeTempRepo({
      'AGENTS.md': 'Edit `src/nonexistent.ts`.\n',
    });
    const res = await runScan(repo);
    expect(res.findings).toHaveLength(1);
    expect(['error', 'warning', 'unverified']).toContain(res.findings[0]?.confidence);
  });
});
