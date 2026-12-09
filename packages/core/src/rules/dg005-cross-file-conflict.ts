import type { Claim, CommandPurpose, Finding, Rule, RuleContext } from '../types.js';

const TRACKED_PURPOSES: CommandPurpose[] = ['test', 'build', 'lint', 'dev', 'format'];

export const dg005CrossFileConflict: Rule = {
  id: 'DG005',
  name: 'cross-file-conflict',
  description: 'Detect conflicting commands for clearly equivalent purposes across instruction files.',
  defaultSeverity: 'warn',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG005');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    if (context.files.length < 2) return [];

    // Group by (scopeDir, purpose)
    const byScopeAndPurpose = new Map<string, Claim[]>();

    for (const file of context.files) {
      for (const claim of file.claims) {
        if (claim.kind !== 'command') continue;
        const purpose = claim.metadata?.purpose;
        if (!purpose || !TRACKED_PURPOSES.includes(purpose)) continue;

        const key = `${file.scopeDir}::${purpose}`;
        const list = byScopeAndPurpose.get(key) ?? [];
        list.push(claim);
        byScopeAndPurpose.set(key, list);
      }
    }

    const findings: Finding[] = [];

    for (const [key, claims] of byScopeAndPurpose.entries()) {
      const purpose = key.split('::')[1]!;
      const uniqueNormalized = new Map<string, Claim>();
      for (const c of claims) {
        if (!uniqueNormalized.has(c.normalized)) {
          uniqueNormalized.set(c.normalized, c);
        }
      }

      if (uniqueNormalized.size > 1) {
        // Ensure they come from at least 2 different files
        const distinctFiles = new Set(claims.map((c) => c.file));
        if (distinctFiles.size < 2) continue;

        const variants = Array.from(uniqueNormalized.values());
        const primary = variants[0]!;
        const others = variants.slice(1);

        findings.push({
          ruleId: this.id,
          ruleName: this.name,
          severity,
          message: `Conflicting "${purpose}" commands across instruction files: "${primary.normalized}" (${primary.file}) vs ${others.map((o) => `"${o.normalized}" (${o.file})`).join(', ')}.`,
          file: primary.file,
          line: primary.position.line,
          column: primary.position.column,
          hint: `Standardize the "${purpose}" command across all instruction files in the same scope.`,
          relatedLocations: others.map((o) => ({
            file: o.file,
            line: o.position.line,
            column: o.position.column,
            message: `Alternative "${purpose}" command: ${o.normalized}`,
          })),
        });
      }
    }

    return findings;
  },
};
