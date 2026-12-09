import fs from 'node:fs/promises';
import path from 'node:path';
import type { FilesystemFacts, GradleFacts } from '../types.js';

const STANDARD_GRADLE_TASKS = [
  'build',
  'assemble',
  'check',
  'test',
  'clean',
  'jar',
  'classes',
  'testClasses',
  'tasks',
  'dependencies',
  'projects',
  'properties',
  'run',
  'bootRun',
  'bootJar',
];

export async function collectGradleFacts(
  repoRoot: string,
  fsFacts: FilesystemFacts
): Promise<GradleFacts> {
  const hasBuildGradle =
    fsFacts.files.has('build.gradle') || fsFacts.files.has('build.gradle.kts');
  const hasSettingsGradle =
    fsFacts.files.has('settings.gradle') || fsFacts.files.has('settings.gradle.kts');
  const hasWrapper = fsFacts.files.has('gradlew');
  const hasWrapperBat = fsFacts.files.has('gradlew.bat');

  const tasks = new Set<string>(hasBuildGradle ? STANDARD_GRADLE_TASKS : []);

  for (const file of ['build.gradle', 'build.gradle.kts']) {
    if (!fsFacts.files.has(file)) continue;
    try {
      const content = await fs.readFile(path.join(repoRoot, file), 'utf8');
      // Match `tasks.register("foo")` or `task foo`
      const registerRegex = /tasks\.register(?:<[^>]+>)?\(\s*["']([A-Za-z0-9_-]+)["']/g;
      let m: RegExpExecArray | null;
      while ((m = registerRegex.exec(content)) !== null) {
        if (m[1]) tasks.add(m[1]);
      }
      const taskRegex = /^\s*task\s+([A-Za-z0-9_-]+)/gm;
      while ((m = taskRegex.exec(content)) !== null) {
        if (m[1]) tasks.add(m[1]);
      }
    } catch {
      // Skip unreadable gradle file
    }
  }

  return {
    hasBuildGradle,
    hasSettingsGradle,
    hasWrapper,
    hasWrapperBat,
    tasks,
  };
}
