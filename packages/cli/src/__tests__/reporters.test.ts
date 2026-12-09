import { describe, expect, it } from 'vitest';
import type { ScanResult } from '@driftguard/core';
import { escapeGitHubData, formatGitHub, formatJson, formatPretty, formatSarif } from '../reporters/index.js';

const mockResult: ScanResult = {
  version: '0.1.0',
  repoRoot: '/tmp/repo',
  files: [],
  findings: [
    {
      ruleId: 'DG001',
      ruleName: 'missing-path',
      severity: 'error',
      message: 'Referenced path "src/foo.ts" does not exist.',
      file: 'AGENTS.md',
      line: 4,
      column: 5,
      hint: 'Update AGENTS.md',
    },
  ],
  suppressedFindings: [],
  summary: {
    filesScanned: 1,
    claimsExtracted: 1,
    errors: 1,
    warnings: 0,
    infos: 0,
    suppressed: 0,
    durationMs: 12,
  },
};

describe('Reporters', () => {
  it('formatPretty renders file, line:col, ruleId, and summary', () => {
    const out = formatPretty(mockResult, { noColor: true });
    expect(out).toContain('AGENTS.md');
    expect(out).toContain('4:5');
    expect(out).toContain('DG001');
    expect(out).toContain('1 error(s)');
  });

  it('formatJson renders valid versioned JSON', () => {
    const parsed = JSON.parse(formatJson(mockResult)) as { schemaVersion: string; findings: unknown[] };
    expect(parsed.schemaVersion).toBe('1.0.0');
    expect(parsed.findings).toHaveLength(1);
  });

  it('formatSarif renders valid SARIF 2.1.0', () => {
    const parsed = JSON.parse(formatSarif(mockResult)) as { version: string; runs: unknown[] };
    expect(parsed.version).toBe('2.1.0');
    expect(parsed.runs).toHaveLength(1);
  });

  it('formatGitHub escapes workflow command characters', () => {
    expect(escapeGitHubData('100%\r\ninjected')).toBe('100%25%0D%0Ainjected');
    const out = formatGitHub(mockResult);
    expect(out).toContain('::error file=AGENTS.md,line=4,col=5,title=DG001 (missing-path)::');
  });
});
