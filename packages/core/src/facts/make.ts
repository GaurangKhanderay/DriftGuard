import fs from 'node:fs/promises';
import path from 'node:path';
import type { FilesystemFacts, MakeFacts } from '../types.js';

const TARGET_LINE_REGEX = /^([A-Za-z0-9_.-]+)\s*:(?!=)/;
const PHONY_LINE_REGEX = /^\.PHONY\s*:\s*(.+)$/;

export async function collectMakeFacts(
  repoRoot: string,
  fsFacts: FilesystemFacts
): Promise<MakeFacts> {
  const makefiles: string[] = [];
  const targetsByDir = new Map<string, Set<string>>();
  const phonyTargetsByDir = new Map<string, Set<string>>();

  for (const relFile of fsFacts.files) {
    const base = path.posix.basename(relFile);
    if (base === 'Makefile' || base === 'GNUmakefile') {
      makefiles.push(relFile);
      const dir = path.posix.dirname(relFile) === '.' ? '' : path.posix.dirname(relFile);
      const targets = new Set<string>();
      const phony = new Set<string>();

      try {
        const content = await fs.readFile(path.join(repoRoot, relFile), 'utf8');
        for (const line of content.split(/\r?\n/)) {
          const phonyMatch = PHONY_LINE_REGEX.exec(line);
          if (phonyMatch?.[1]) {
            for (const t of phonyMatch[1].trim().split(/\s+/)) {
              if (t) {
                phony.add(t);
                targets.add(t);
              }
            }
            continue;
          }
          const targetMatch = TARGET_LINE_REGEX.exec(line);
          if (targetMatch?.[1] && !targetMatch[1].startsWith('.')) {
            targets.add(targetMatch[1]);
          }
        }
      } catch {
        // Skip unreadable Makefile
      }

      targetsByDir.set(dir, targets);
      phonyTargetsByDir.set(dir, phony);
    }
  }

  return {
    hasMakefile: makefiles.length > 0,
    makefiles,
    targetsByDir,
    phonyTargetsByDir,
  };
}
