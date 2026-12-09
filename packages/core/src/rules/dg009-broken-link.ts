import path from 'node:path';
import type { Finding, Rule, RuleContext } from '../types.js';

export const dg009BrokenLink: Rule = {
  id: 'DG009',
  name: 'broken-link',
  description: 'Detect missing relative Markdown link targets.',
  defaultSeverity: 'error',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG009');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    const findings: Finding[] = [];
    const { files, directories } = context.facts.filesystem;

    for (const file of context.files) {
      const fileDir = path.posix.dirname(file.path) === '.' ? '' : path.posix.dirname(file.path);

      for (const claim of file.claims) {
        if (claim.kind !== 'markdown-link') continue;

        let target = claim.normalized;
        try {
          target = decodeURIComponent(target);
        } catch {
          // Keep raw target if malformed percent-encoding
        }
        const resolved = target.startsWith('/')
          ? target.slice(1)
          : path.posix.normalize(fileDir ? path.posix.join(fileDir, target) : target);

        // Prevent escaping repo root
        if (resolved.startsWith('..')) {
          claim.status = 'invalid';
          findings.push({
            ruleId: this.id,
            ruleName: this.name,
            severity,
            message: `Relative Markdown link "${claim.raw}" points outside the repository.`,
            file: file.path,
            line: claim.position.line,
            column: claim.position.column,
            hint: `Use a repository-relative link or a full URL.`,
          });
          continue;
        }

        const cleanResolved = resolved.replace(/\/$/, '');
        if (!files.has(cleanResolved) && !directories.has(cleanResolved)) {
          claim.status = 'invalid';
          findings.push({
            ruleId: this.id,
            ruleName: this.name,
            severity,
            confidence: 'error',
            message: `Broken Markdown link "${claim.raw}" (resolved to "${cleanResolved}", which does not exist).`,
            file: file.path,
            line: claim.position.line,
            column: claim.position.column,
            hint: `Update the link target in ${file.path} or restore "${cleanResolved}".`,
          });
        } else {
          claim.status = 'verified';
        }
      }
    }

    return findings;
  },
};
