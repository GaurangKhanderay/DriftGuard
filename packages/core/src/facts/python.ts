import fs from 'node:fs/promises';
import path from 'node:path';
import type { FilesystemFacts, PythonFacts } from '../types.js';

export async function collectPythonFacts(
  repoRoot: string,
  fsFacts: FilesystemFacts
): Promise<PythonFacts> {
  const hasPyproject = fsFacts.files.has('pyproject.toml');
  const hasTox = fsFacts.files.has('tox.ini');
  const hasNox = fsFacts.files.has('noxfile.py');
  const hasPytestIni = fsFacts.files.has('pytest.ini');

  const scripts: Record<string, string> = {};
  let requiresPython: string | undefined;

  if (hasPyproject) {
    try {
      const content = await fs.readFile(path.join(repoRoot, 'pyproject.toml'), 'utf8');
      const reqMatch = /requires-python\s*=\s*["']([^"']+)["']/.exec(content);
      if (reqMatch?.[1]) {
        requiresPython = reqMatch[1];
      }

      const scriptsSection = /\[project\.scripts\]([\s\S]*?)(?:\n\[|$)/.exec(content);
      if (scriptsSection?.[1]) {
        for (const line of scriptsSection[1].split(/\r?\n/)) {
          const kv = /^\s*([A-Za-z0-9_.-]+)\s*=\s*["']([^"']+)["']/.exec(line);
          if (kv?.[1] && kv[2]) {
            scripts[kv[1]] = kv[2];
          }
        }
      }
    } catch {
      // Skip unreadable pyproject.toml
    }
  }

  return {
    hasPyproject,
    hasTox,
    hasNox,
    hasPytestIni,
    scripts,
    requiresPython,
  };
}
