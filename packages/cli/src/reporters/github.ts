import type { ScanResult, Severity } from '@driftguard/core';

/**
 * Escape untrusted values for GitHub workflow commands to prevent injection.
 * https://docs.github.com/en/actions/using-workflows/workflow-commands-for-github-actions
 */
export function escapeGitHubData(value: string): string {
  return value.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

export function escapeGitHubProperty(value: string): string {
  return escapeGitHubData(value).replace(/:/g, '%3A').replace(/,/g, '%2C');
}

function toGitHubCommand(severity: Severity): 'error' | 'warning' | 'notice' {
  switch (severity) {
    case 'error':
      return 'error';
    case 'warn':
      return 'warning';
    case 'info':
      return 'notice';
  }
}

export function formatGitHub(result: ScanResult): string {
  const lines: string[] = [];
  for (const f of result.findings) {
    const cmd = toGitHubCommand(f.severity);
    const file = escapeGitHubProperty(f.file);
    const title = escapeGitHubProperty(`${f.ruleId} (${f.ruleName})`);
    const msg = escapeGitHubData(f.hint ? `${f.message} (${f.hint})` : f.message);
    lines.push(`::${cmd} file=${file},line=${f.line},col=${f.column},title=${title}::${msg}`);
  }
  return lines.join('\n');
}
