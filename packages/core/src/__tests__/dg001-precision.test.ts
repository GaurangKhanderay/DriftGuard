import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runScan } from '../engine.js';

const tempDirs: string[] = [];

async function makeTempRepo(files: Record<string, string>): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'driftguard-dg001-'));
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

describe('DG001 Precision & Classification', () => {
  it('flags genuine missing file and directory references', async () => {
    const repo = await makeTempRepo({
      'src/real.ts': 'export const a = 1;\n',
      'AGENTS.md': [
        '- Edit `src/real.ts` (exists).',
        '- Edit `src/missing.ts` (missing).',
        '- Check `src/missing-dir/` (missing dir).',
      ].join('\n'),
    });
    const res = await runScan(repo);
    const dg001 = res.findings.filter((f) => f.ruleId === 'DG001');
    expect(dg001).toHaveLength(2);
    expect(dg001.some((f) => f.message.includes('src/missing.ts'))).toBe(true);
    expect(dg001.some((f) => f.message.includes('src/missing-dir/'))).toBe(true);
  });

  it('skips illustrative examples (e.g., for example, such as)', async () => {
    const repo = await makeTempRepo({
      'CLAUDE.md': [
        'Create a changelog file, for example `.changelog/close-socket.md`.',
        'Add tests in files such as `tests/example.test.ts`.',
        'Use a config file (e.g. `config/local.json`).',
      ].join('\n'),
    });
    const res = await runScan(repo);
    expect(res.findings.filter((f) => f.ruleId === 'DG001')).toHaveLength(0);
  });

  it('skips negative instructions and optional/conditional paths', async () => {
    const repo = await makeTempRepo({
      'AGENTS.md': [
        'Do not create `src/legacy/old.ts`.',
        'Load `.env.local` if it exists.',
        'Optional: `docs/extra.md`.',
      ].join('\n'),
    });
    const res = await runScan(repo);
    expect(res.findings.filter((f) => f.ruleId === 'DG001')).toHaveLength(0);
  });

  it('preserves genuine missing paths with conditional/table/list phrasing', async () => {
    const repo = await makeTempRepo({
      'AGENTS.md': [
        '- Update `src/core/config.ts` if necessary.',
        '| File | Purpose |',
        '| --- | --- |',
        '| `src/core/engine.ts` | Main engine |',
      ].join('\n'),
    });
    const res = await runScan(repo);
    const dg001 = res.findings.filter((f) => f.ruleId === 'DG001');
    expect(dg001).toHaveLength(2);
    expect(dg001.some((f) => f.message.includes('src/core/config.ts'))).toBe(true);
    expect(dg001.some((f) => f.message.includes('src/core/engine.ts'))).toBe(true);
  });

  it('reproduces and suppresses long-paragraph illustrative examples (.changelog/ and close-socket.md)', async () => {
    const repo = await makeTempRepo({
      'CLAUDE.md':
        '- ' +
        'A'.repeat(210) +
        ' An entry is a new file in `.changelog/`, the directory beside `CHANGELOG.md`, under any name such as `close-socket.md`.\n',
    });
    const res = await runScan(repo);
    const dg001 = res.findings.filter((f) => f.ruleId === 'DG001');
    expect(dg001.some((f) => f.message.includes('.changelog/'))).toBe(false);
    expect(dg001.some((f) => f.message.includes('close-socket.md'))).toBe(false);
  });

  it('skips code expressions like import(...) and Node.js builtin subpaths like fs/promises', async () => {
    const repo = await makeTempRepo({
      'CLAUDE.md': [
        'Use `import(\'./relative/path\')` for dynamic imports.',
        'Import `fs/promises` instead of `fs`.',
      ].join('\n'),
    });
    const res = await runScan(repo);
    expect(res.findings.filter((f) => f.ruleId === 'DG001')).toHaveLength(0);
  });

  it('does not suppress ordinary repo paths with similar names to Node built-ins', async () => {
    const repo = await makeTempRepo({
      'AGENTS.md': 'Edit `src/fs/promises.ts` to update the wrapper.\n',
    });
    const res = await runScan(repo);
    const dg001 = res.findings.filter((f) => f.ruleId === 'DG001');
    expect(dg001).toHaveLength(1);
    expect(dg001[0]?.message).toContain('src/fs/promises.ts');
  });
});
