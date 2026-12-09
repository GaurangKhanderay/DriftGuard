import type { Finding, Rule, RuleContext } from '../types.js';

/**
 * DG006: shadowed-file
 * Only reports combinations where official tool documentation confirms shadowing/precedence.
 * Currently verified:
 * - Cursor: `.cursorrules` (legacy) alongside `.cursor/rules/*.mdc` (modern)
 * - Claude Code: `CLAUDE.md` alongside `CLAUDE.local.md` (informational: local overrides/extends)
 */
export const dg006ShadowedFile: Rule = {
  id: 'DG006',
  name: 'shadowed-file',
  description: 'Detect potentially confusing instruction-file combinations based on verified tool loading behavior.',
  defaultSeverity: 'info',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG006');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    const findings: Finding[] = [];
    const byPath = new Map(context.files.map((f) => [f.path, f]));

    const legacyCursor = byPath.get('.cursorrules');
    const modernCursorRules = context.files.filter(
      (f) => f.tool === 'cursor' && f.path.startsWith('.cursor/rules/')
    );

    if (legacyCursor && modernCursorRules.length > 0) {
      findings.push({
        ruleId: this.id,
        ruleName: this.name,
        severity,
        message: `Legacy ".cursorrules" exists alongside modern ".cursor/rules/*.mdc" files.`,
        file: legacyCursor.path,
        line: 1,
        column: 1,
        hint: `Cursor recommends migrating ".cursorrules" into ".cursor/rules/*.mdc" to avoid precedence confusion.`,
        relatedLocations: modernCursorRules.slice(0, 3).map((r) => ({
          file: r.path,
          line: 1,
          column: 1,
          message: 'Modern Cursor rule file',
        })),
      });
    }

    return findings;
  },
};
