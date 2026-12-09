import fs from 'node:fs/promises';
import path from 'node:path';
import type { FilesystemFacts, MavenFacts } from '../types.js';

const STANDARD_MAVEN_PHASES = new Set([
  'validate',
  'initialize',
  'generate-sources',
  'process-sources',
  'generate-resources',
  'process-resources',
  'compile',
  'process-classes',
  'generate-test-sources',
  'process-test-sources',
  'generate-test-resources',
  'process-test-resources',
  'test-compile',
  'process-test-classes',
  'test',
  'prepare-package',
  'package',
  'pre-integration-test',
  'integration-test',
  'post-integration-test',
  'verify',
  'install',
  'deploy',
  'clean',
  'site',
]);

export async function collectMavenFacts(
  repoRoot: string,
  fsFacts: FilesystemFacts
): Promise<MavenFacts> {
  const hasPom = fsFacts.files.has('pom.xml');
  const hasWrapper = fsFacts.files.has('mvnw');
  const hasWrapperCmd = fsFacts.files.has('mvnw.cmd');

  let javaVersion: string | undefined;
  let compilerRelease: string | undefined;
  const modules: string[] = [];

  if (hasPom) {
    try {
      const pom = await fs.readFile(path.join(repoRoot, 'pom.xml'), 'utf8');
      const javaMatch = /<java\.version>\s*([^<\s]+)\s*<\/java\.version>/.exec(pom);
      if (javaMatch?.[1]) javaVersion = javaMatch[1];

      const releaseMatch =
        /<maven\.compiler\.release>\s*([^<\s]+)\s*<\/maven\.compiler\.release>/.exec(pom);
      if (releaseMatch?.[1]) compilerRelease = releaseMatch[1];

      if (!compilerRelease) {
        const sourceMatch =
          /<maven\.compiler\.source>\s*([^<\s]+)\s*<\/maven\.compiler\.source>/.exec(pom);
        if (sourceMatch?.[1]) compilerRelease = sourceMatch[1];
      }

      const moduleRegex = /<module>\s*([^<\s]+)\s*<\/module>/g;
      let m: RegExpExecArray | null;
      while ((m = moduleRegex.exec(pom)) !== null) {
        if (m[1]) modules.push(m[1]);
      }
    } catch {
      // Skip unreadable pom.xml
    }
  }

  return {
    hasPom,
    hasWrapper,
    hasWrapperCmd,
    javaVersion,
    compilerRelease,
    modules,
    lifecyclePhases: STANDARD_MAVEN_PHASES,
  };
}
