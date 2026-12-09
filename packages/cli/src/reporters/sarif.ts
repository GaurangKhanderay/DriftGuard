import { ALL_RULES, type ScanResult, type Severity } from '@driftguard/core';

function toSarifLevel(severity: Severity): 'error' | 'warning' | 'note' {
  switch (severity) {
    case 'error':
      return 'error';
    case 'warn':
      return 'warning';
    case 'info':
      return 'note';
  }
}

export function formatSarif(result: ScanResult): string {
  const sarif = {
    $schema:
      'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'Driftguard',
            version: result.version,
            informationUri: 'https://github.com/driftguard/driftguard',
            rules: ALL_RULES.map((r) => ({
              id: r.id,
              name: r.name,
              shortDescription: { text: r.description },
              defaultConfiguration: {
                level: toSarifLevel(r.defaultSeverity),
              },
            })),
          },
        },
        results: result.findings.map((f) => ({
          ruleId: f.ruleId,
          level: toSarifLevel(f.severity),
          properties: {
            confidence: f.confidence ?? (f.severity === 'error' ? 'error' : 'warning'),
          },
          message: {
            text: f.hint ? `${f.message} Hint: ${f.hint}` : f.message,
          },
          locations: [
            {
              physicalLocation: {
                artifactLocation: {
                  uri: f.file,
                  uriBaseId: '%SRCROOT%',
                },
                region: {
                  startLine: f.line,
                  startColumn: f.column,
                },
              },
            },
          ],
        })),
      },
    ],
  };

  return JSON.stringify(sarif, null, 2);
}
