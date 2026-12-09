import pc from 'picocolors';
import type { Finding, ScanResult, Severity } from '@driftguard/core';

function formatSeverity(severity: Severity, noColor: boolean): string {
  if (noColor) return severity.toUpperCase().padEnd(5);
  switch (severity) {
    case 'error':
      return pc.red(pc.bold('ERROR'));
    case 'warn':
      return pc.yellow(pc.bold('WARN '));
    case 'info':
      return pc.cyan(pc.bold('INFO '));
  }
}

export function formatPretty(result: ScanResult, options: { noColor?: boolean } = {}): string {
  const noColor = options.noColor ?? false;
  const lines: string[] = [];

  if (result.findings.length === 0) {
    const msg = `✓ Driftguard: ${result.summary.filesScanned} file(s) scanned, 0 issues found (${result.summary.durationMs}ms).`;
    return noColor ? msg : pc.green(msg);
  }

  const byFile = new Map<string, Finding[]>();
  for (const f of result.findings) {
    const list = byFile.get(f.file) ?? [];
    list.push(f);
    byFile.set(f.file, list);
  }

  for (const [file, findings] of byFile.entries()) {
    lines.push('');
    lines.push(noColor ? file : pc.underline(pc.bold(file)));
    for (const f of findings) {
      const loc = `${f.line}:${f.column}`.padEnd(8);
      const sev = formatSeverity(f.severity, noColor);
      const rule = noColor ? f.ruleId : pc.dim(f.ruleId);
      lines.push(`  ${noColor ? loc : pc.dim(loc)} ${sev} ${rule}  ${f.message}`);
      if (f.hint) {
        lines.push(`           ${noColor ? `hint: ${f.hint}` : pc.dim(`hint: ${f.hint}`)}`);
      }
    }
  }

  lines.push('');
  const summaryParts = [
    `${result.summary.errors} error(s)`,
    `${result.summary.warnings} warning(s)`,
    `${result.summary.infos} info(s)`,
  ];
  if (result.summary.suppressed > 0) {
    summaryParts.push(`${result.summary.suppressed} suppressed`);
  }
  const summaryLine = `Scanned ${result.summary.filesScanned} file(s) in ${result.summary.durationMs}ms: ${summaryParts.join(', ')}.`;
  lines.push(noColor ? summaryLine : pc.bold(summaryLine));

  return lines.join('\n');
}
