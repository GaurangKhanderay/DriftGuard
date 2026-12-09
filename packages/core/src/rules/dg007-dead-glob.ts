import fg from 'fast-glob';
import { DEFAULT_EXCLUDE_PATTERNS } from '../discovery/index.js';
import type { Finding, Rule, RuleContext } from '../types.js';

export const dg007DeadGlob: Rule = {
  id: 'DG007',
  name: 'dead-glob',
  description: 'Detect Cursor rule globs matching zero relevant repository files.',
  defaultSeverity: 'warn',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG007');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    const findings: Finding[] = [];

    for (const file of context.files) {
      for (const claim of file.claims) {
        if (claim.kind !== 'cursor-glob') continue;

        const pattern = claim.normalized.replace(/^\/+/, '');
        const matches = fg.sync(pattern, {
          cwd: context.repoRoot,
          ignore: DEFAULT_EXCLUDE_PATTERNS,
          dot: true,
          onlyFiles: true,
          followSymbolicLinks: false,
        });

        if (matches.length === 0) {
          claim.status = 'invalid';
          findings.push({
            ruleId: this.id,
            ruleName: this.name,
            severity,
            confidence: 'warning',
            message: `Cursor rule glob "${pattern}" matches 0 files in the repository.`,
            file: file.path,
            line: claim.position.line,
            column: claim.position.column,
            hint: `Update or remove the glob "${pattern}" in ${file.path} so the rule applies to existing files.`,
          });
        } else {
          claim.status = 'verified';
        }
      }
    }

    return findings;
  },
};
