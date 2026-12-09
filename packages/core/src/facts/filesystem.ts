import fg from 'fast-glob';
import path from 'node:path';
import type { FilesystemFacts } from '../types.js';
import { DEFAULT_EXCLUDE_PATTERNS, normalizePosixPath } from '../discovery/index.js';

export async function collectFilesystemFacts(repoRoot: string): Promise<FilesystemFacts> {
  const resolvedRoot = path.resolve(repoRoot);
  const entries = await fg(['**/*'], {
    cwd: resolvedRoot,
    ignore: DEFAULT_EXCLUDE_PATTERNS,
    dot: true,
    onlyFiles: false,
    markDirectories: true,
    followSymbolicLinks: false,
  });

  const files = new Set<string>();
  const directories = new Set<string>(['']);

  for (const entry of entries) {
    const norm = normalizePosixPath(entry);
    if (norm.endsWith('/')) {
      directories.add(norm.slice(0, -1));
    } else {
      files.add(norm);
      const dir = path.posix.dirname(norm);
      if (dir !== '.') {
        directories.add(dir);
      }
    }
  }

  return {
    rootDir: resolvedRoot,
    files,
    directories,
    caseSensitive: process.platform !== 'win32' && process.platform !== 'darwin',
  };
}
