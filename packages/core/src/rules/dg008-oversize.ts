import type { Finding, Rule, RuleContext } from '../types.js';

const DEFAULT_MAX_LINES = 300;
const DEFAULT_MAX_BYTES = 32 * 1024; // 32 KiB

export const dg008Oversize: Rule = {
  id: 'DG008',
  name: 'oversize',
  description: 'Detect configurable instruction file size and line-count limits.',
  defaultSeverity: 'warn',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG008');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    const maxLines = typeof cfg.maxLines === 'number' ? cfg.maxLines : DEFAULT_MAX_LINES;
    const maxBytes = typeof cfg.maxBytes === 'number' ? cfg.maxBytes : DEFAULT_MAX_BYTES;

    const findings: Finding[] = [];

    for (const file of context.files) {
      if (file.lineCount > maxLines) {
        findings.push({
          ruleId: this.id,
          ruleName: this.name,
          severity,
          message: `Instruction file has ${file.lineCount} lines, exceeding the configured limit of ${maxLines} lines.`,
          file: file.path,
          line: 1,
          column: 1,
          hint: `Split large instructions into scoped files (e.g. .claude/rules/ or .cursor/rules/) to stay within ${maxLines} lines.`,
        });
      } else if (file.byteSize > maxBytes) {
        findings.push({
          ruleId: this.id,
          ruleName: this.name,
          severity,
          message: `Instruction file size (${file.byteSize} bytes) exceeds the configured limit of ${maxBytes} bytes.`,
          file: file.path,
          line: 1,
          column: 1,
          hint: `Reduce file size below ${maxBytes} bytes or split into smaller scoped rules.`,
        });
      }
    }

    return findings;
  },
};
