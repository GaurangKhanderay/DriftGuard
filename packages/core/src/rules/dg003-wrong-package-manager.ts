import type { Finding, Rule, RuleContext } from '../types.js';

const NODE_PM_RUNNERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);

export const dg003WrongPackageManager: Rule = {
  id: 'DG003',
  name: 'wrong-package-manager',
  description: 'Detect clear conflicts between package-manager instructions and repository configuration.',
  defaultSeverity: 'warn',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG003');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    const expected = context.facts.node.detectedPackageManager;
    if (!expected) return [];

    const findings: Finding[] = [];

    for (const file of context.files) {
      for (const claim of file.claims) {
        if (claim.kind !== 'command') continue;
        const runner = claim.metadata?.runner;
        if (!runner || !NODE_PM_RUNNERS.has(runner)) continue;

        if (runner !== expected) {
          findings.push({
            ruleId: this.id,
            ruleName: this.name,
            severity,
            message: `Command "${claim.raw}" uses "${runner}", but repository configuration indicates "${expected}".`,
            file: file.path,
            line: claim.position.line,
            column: claim.position.column,
            hint: `Use "${expected}" instead of "${runner}", or update packageManager / lockfiles if the project migrated.`,
          });
        }
      }
    }

    return findings;
  },
};
