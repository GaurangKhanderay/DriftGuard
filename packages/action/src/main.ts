import * as core from '@actions/core';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  ALL_RULES,
  isSeverityAtOrAbove,
  loadConfig,
  runScan,
  type Config,
  type Severity,
} from '@driftguard/core';

function toSarifLevel(severity: Severity): 'error' | 'warning' | 'note' {
  if (severity === 'error') return 'error';
  if (severity === 'warn') return 'warning';
  return 'note';
}

async function run(): Promise<void> {
  try {
    const configPath = core.getInput('config') || undefined;
    const failOnInput = core.getInput('fail-on') || 'error';
    const workingDir = path.resolve(core.getInput('working-directory') || '.');
    const sarifFile = core.getInput('sarif-file') || undefined;

    const validFailOn = new Set(['error', 'warn', 'info', 'none']);
    if (!validFailOn.has(failOnInput)) {
      core.setFailed(`Invalid fail-on input: "${failOnInput}". Expected error, warn, info, or none.`);
      return;
    }

    const config = await loadConfig(workingDir, configPath);
    config.failOn = failOnInput as Config['failOn'];

    const result = await runScan(workingDir, { config });

    core.setOutput('errors', String(result.summary.errors));
    core.setOutput('warnings', String(result.summary.warnings));
    core.setOutput('infos', String(result.summary.infos));
    core.setOutput('files-scanned', String(result.summary.filesScanned));

    for (const f of result.findings) {
      const props: core.AnnotationProperties = {
        file: f.file,
        startLine: f.line,
        startColumn: f.column,
        title: `${f.ruleId} (${f.ruleName})`,
      };
      const msg = f.hint ? `${f.message} (${f.hint})` : f.message;
      if (f.severity === 'error') {
        core.error(msg, props);
      } else if (f.severity === 'warn') {
        core.warning(msg, props);
      } else {
        core.notice(msg, props);
      }
    }

    if (sarifFile) {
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
                rules: ALL_RULES.map((r) => ({
                  id: r.id,
                  name: r.name,
                  shortDescription: { text: r.description },
                })),
              },
            },
            results: result.findings.map((f) => ({
              ruleId: f.ruleId,
              level: toSarifLevel(f.severity),
              message: { text: f.message },
              locations: [
                {
                  physicalLocation: {
                    artifactLocation: { uri: f.file, uriBaseId: '%SRCROOT%' },
                    region: { startLine: f.line, startColumn: f.column },
                  },
                },
              ],
            })),
          },
        ],
      };
      const outPath = path.resolve(workingDir, sarifFile);
      await fs.mkdir(path.dirname(outPath), { recursive: true });
      await fs.writeFile(outPath, JSON.stringify(sarif, null, 2), 'utf8');
    }

    const hasFailing = result.findings.some((f) => isSeverityAtOrAbove(f.severity, config.failOn));
    if (hasFailing) {
      core.setFailed(
        `Driftguard found ${result.summary.errors} error(s) and ${result.summary.warnings} warning(s).`
      );
    }
  } catch (err) {
    core.setFailed(err instanceof Error ? err.message : String(err));
  }
}

void run();
