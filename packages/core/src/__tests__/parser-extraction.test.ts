import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '../parser/index.js';
import { extractClaims, tokenizeShellLine } from '../extraction/index.js';

describe('parseMarkdown', () => {
  it('parses Cursor MDC YAML frontmatter and adjusts body line numbers', () => {
    const md = [
      '---',
      'description: TypeScript rules',
      'globs: ["src/**/*.ts"]',
      'alwaysApply: false',
      '---',
      '# Heading',
      'Use `pnpm test`.',
    ].join('\n');

    const parsed = parseMarkdown(md);
    expect(parsed.frontmatter?.description).toBe('TypeScript rules');
    expect(parsed.frontmatter?.globs).toEqual(['src/**/*.ts']);
    expect(parsed.headings[0]?.position.line).toBe(6);
    expect(parsed.inlineCodes[0]?.position.line).toBe(7);
  });

  it('parses inline suppressions', () => {
    const md = [
      '<!-- driftguard-ignore DG001 -->',
      'Edit `src/missing.ts`.',
      '<!-- driftguard-ignore-file DG008 -->',
    ].join('\n');

    const parsed = parseMarkdown(md);
    expect(parsed.suppressions).toHaveLength(2);
    expect(parsed.suppressions[0]).toEqual({
      ruleIds: ['DG001'],
      line: 1,
      scope: 'next-line',
    });
    expect(parsed.suppressions[1]).toEqual({
      ruleIds: ['DG008'],
      line: 3,
      scope: 'file',
    });
  });
});

describe('tokenizeShellLine', () => {
  it('respects quoted arguments', () => {
    expect(tokenizeShellLine('npm run "build:prod" -- --out "dist/my app"')).toEqual([
      'npm',
      'run',
      'build:prod',
      '--',
      '--out',
      'dist/my app',
    ]);
  });

  it('returns null for unclosed quotes or subshells', () => {
    expect(tokenizeShellLine('echo "unclosed')).toBeNull();
    expect(tokenizeShellLine('echo $(pwd)')).toBeNull();
  });
});

describe('extractClaims', () => {
  it('extracts commands, paths, links, and cursor globs', () => {
    const md = [
      '---',
      'globs: ["src/**/*.ts"]',
      '---',
      'Run `pnpm test` and check `src/index.ts`.',
      'See [Guide](docs/guide.md).',
    ].join('\n');

    const parsed = parseMarkdown(md);
    const claims = extractClaims(parsed, 'AGENTS.md');

    expect(claims.some((c) => c.kind === 'cursor-glob' && c.normalized === 'src/**/*.ts')).toBe(true);
    expect(claims.some((c) => c.kind === 'command' && c.metadata?.runner === 'pnpm' && c.metadata?.target === 'test')).toBe(true);
    expect(claims.some((c) => c.kind === 'path' && c.normalized === 'src/index.ts')).toBe(true);
    expect(claims.some((c) => c.kind === 'markdown-link' && c.normalized === 'docs/guide.md')).toBe(true);
  });
});
