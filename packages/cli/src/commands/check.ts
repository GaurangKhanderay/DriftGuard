import fs from 'node:fs/promises';
import path from 'node:path';
import {
  isSeverityAtOrAbove,
  loadConfig,
  runScan,
  type Config,
} from '@driftguard/core';
import { formatGitHub, formatJson, formatPretty, formatSarif } from '../reporters/index.js';

export interface CheckOptions {
  format: string;
  color: boolean;
  config?: string;
  failOn?: string;
  cwd?: string;
}

async function findRepoRoot(startDir: string): Promise<string> {
  let current = path.resolve(startDir);
  while (true) {
    try {
      await fs.access(path.join(current, '.git'));
      return current;
    } catch {
      const parent = path.dirname(current);
      if (parent === current) {
        return path.resolve(startDir);
      }
      current = parent;
    }
  }
}

export async function runCheckCommand(options: CheckOptions): Promise<number> {
  const validFormats = new Set(['pretty', 'json', 'sarif', 'github']);
  if (!validFormats.has(options.format)) {
    console.error(`Invalid format "${options.format}". Expected one of: pretty, json, sarif, github.`);
    return 2;
  }

  const validFailOn = new Set(['error', 'warn', 'info', 'none']);
  if (options.failOn && !validFailOn.has(options.failOn)) {
    console.error(`Invalid --fail-on value "${options.failOn}". Expected one of: error, warn, info, none.`);
    return 2;
  }

  try {
    const startDir = options.cwd ? path.resolve(options.cwd) : process.cwd();
    const repoRoot = await findRepoRoot(startDir);
    const config = await loadConfig(repoRoot, options.config);
    if (options.failOn) {
      config.failOn = options.failOn as Config['failOn'];
    }

    const result = await runScan(repoRoot, { config });

    let output = '';
    switch (options.format) {
      case 'json':
        output = formatJson(result);
        break;
      case 'sarif':
        output = formatSarif(result);
        break;
      case 'github':
        output = formatGitHub(result);
        break;
      case 'pretty':
      default:
        output = formatPretty(result, { noColor: !options.color });
        break;
    }

    if (output) {
      console.log(output);
    }

    const hasFailing = result.findings.some((f) => isSeverityAtOrAbove(f.severity, config.failOn));
    return hasFailing ? 1 : 0;
  } catch (err) {
    console.error(`Driftguard error: ${err instanceof Error ? err.message : String(err)}`);
    return 2;
  }
}
