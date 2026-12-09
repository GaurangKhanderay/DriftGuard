import path from 'node:path';
import type { RepoFacts } from '../types.js';
import { collectFilesystemFacts } from './filesystem.js';
import { collectNodeFacts } from './node.js';
import { collectMakeFacts } from './make.js';
import { collectMavenFacts } from './maven.js';
import { collectGradleFacts } from './gradle.js';
import { collectPythonFacts } from './python.js';

export async function collectRepoFacts(repoRoot: string): Promise<RepoFacts> {
  const resolvedRoot = path.resolve(repoRoot);
  const filesystem = await collectFilesystemFacts(resolvedRoot);

  const [node, make, maven, gradle, python] = await Promise.all([
    collectNodeFacts(resolvedRoot, filesystem),
    collectMakeFacts(resolvedRoot, filesystem),
    collectMavenFacts(resolvedRoot, filesystem),
    collectGradleFacts(resolvedRoot, filesystem),
    collectPythonFacts(resolvedRoot, filesystem),
  ]);

  return {
    rootDir: resolvedRoot,
    filesystem,
    node,
    make,
    maven,
    gradle,
    python,
  };
}
