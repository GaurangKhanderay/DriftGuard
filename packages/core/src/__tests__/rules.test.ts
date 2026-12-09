import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { runScan } from '../engine.js';

const FIXTURES_DIR = path.resolve(import.meta.dirname, '../../../../fixtures');

describe('Driftguard Rules & Fixtures', () => {
  it('clean-node: passes with 0 findings', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'clean-node'));
    expect(res.findings).toHaveLength(0);
    expect(res.summary.filesScanned).toBe(1);
  });

  it('missing-script: detects DG002 for undefined npm script', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'missing-script'));
    expect(res.findings.some((f) => f.ruleId === 'DG002' && f.message.includes('lint'))).toBe(true);
  });

  it('missing-path: detects DG001 for nonexistent path', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'missing-path'));
    expect(res.findings.some((f) => f.ruleId === 'DG001' && f.message.includes('src/nonexistent/app.ts'))).toBe(true);
  });

  it('maven-project: passes with 0 findings for valid Java 21 and ./mvnw test', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'maven-project'));
    expect(res.findings).toHaveLength(0);
  });

  it('gradle-project: passes with 0 findings for registered customCheck task', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'gradle-project'));
    expect(res.findings).toHaveLength(0);
  });

  it('python-project: passes with 0 findings', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'python-project'));
    expect(res.findings).toHaveLength(0);
  });

  it('monorepo: scopes scripts per package.json (web passes, api fails DG002)', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'monorepo'));
    const dg002 = res.findings.filter((f) => f.ruleId === 'DG002');
    expect(dg002).toHaveLength(1);
    expect(dg002[0]?.file).toBe('packages/api/AGENTS.md');
  });

  it('conflicting-instructions: detects DG005 across AGENTS.md and CLAUDE.md', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'conflicting-instructions'));
    expect(res.findings.some((f) => f.ruleId === 'DG005')).toBe(true);
  });

  it('cursor-glob: detects DG007 for dead glob', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'cursor-glob'));
    expect(res.findings.some((f) => f.ruleId === 'DG007')).toBe(true);
  });

  it('broken-links: detects DG009 for missing relative link', async () => {
    const res = await runScan(path.join(FIXTURES_DIR, 'broken-links'));
    expect(res.findings.some((f) => f.ruleId === 'DG009')).toBe(true);
  });
});
