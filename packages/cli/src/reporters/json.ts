import type { ScanResult } from '@driftguard/core';

export function formatJson(result: ScanResult): string {
  const payload = {
    schemaVersion: '1.0.0',
    engineVersion: result.version,
    summary: result.summary,
    findings: result.findings,
    suppressedCount: result.suppressedFindings.length,
  };
  return JSON.stringify(payload, null, 2);
}
