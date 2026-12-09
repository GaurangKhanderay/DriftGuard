import fs from 'node:fs/promises';
import path from 'node:path';
import type { FilesystemFacts, NodeFacts, NodePackageInfo } from '../types.js';

async function readTextIfExists(filePath: string): Promise<string | undefined> {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch {
    return undefined;
  }
}

export async function collectNodeFacts(
  repoRoot: string,
  fsFacts: FilesystemFacts
): Promise<NodeFacts> {
  const packages = new Map<string, NodePackageInfo>();

  for (const relFile of fsFacts.files) {
    if (relFile === 'package.json' || relFile.endsWith('/package.json')) {
      const absPath = path.join(repoRoot, relFile);
      const raw = await readTextIfExists(absPath);
      if (!raw) continue;

      try {
        const pkg = JSON.parse(raw) as {
          name?: unknown;
          scripts?: Record<string, unknown>;
          packageManager?: unknown;
          engines?: Record<string, unknown>;
        };
        const dir = relFile === 'package.json' ? '' : path.posix.dirname(relFile);
        const scripts: Record<string, string> = {};
        if (pkg.scripts && typeof pkg.scripts === 'object') {
          for (const [k, v] of Object.entries(pkg.scripts)) {
            if (typeof v === 'string') scripts[k] = v;
          }
        }
        const engines: NodePackageInfo['engines'] = {};
        if (pkg.engines && typeof pkg.engines === 'object') {
          if (typeof pkg.engines.node === 'string') engines.node = pkg.engines.node;
          if (typeof pkg.engines.npm === 'string') engines.npm = pkg.engines.npm;
          if (typeof pkg.engines.pnpm === 'string') engines.pnpm = pkg.engines.pnpm;
          if (typeof pkg.engines.yarn === 'string') engines.yarn = pkg.engines.yarn;
        }

        packages.set(dir, {
          dir,
          name: typeof pkg.name === 'string' ? pkg.name : undefined,
          scripts,
          packageManager: typeof pkg.packageManager === 'string' ? pkg.packageManager : undefined,
          engines: Object.keys(engines).length > 0 ? engines : undefined,
        });
      } catch {
        // Malformed package.json: skip
      }
    }
  }

  const lockfiles = {
    pnpm: fsFacts.files.has('pnpm-lock.yaml'),
    yarn: fsFacts.files.has('yarn.lock'),
    npm: fsFacts.files.has('package-lock.json'),
    bun: fsFacts.files.has('bun.lock') || fsFacts.files.has('bun.lockb'),
  };

  const rootPackage = packages.get('');
  let detectedPackageManager: NodeFacts['detectedPackageManager'];
  if (rootPackage?.packageManager) {
    const pm = rootPackage.packageManager.split('@')[0];
    if (pm === 'pnpm' || pm === 'yarn' || pm === 'npm' || pm === 'bun') {
      detectedPackageManager = pm;
    }
  }
  if (!detectedPackageManager) {
    const present = (['pnpm', 'yarn', 'npm', 'bun'] as const).filter((k) => lockfiles[k]);
    if (present.length === 1) {
      detectedPackageManager = present[0];
    }
  }

  const nvmrcVersion = fsFacts.files.has('.nvmrc')
    ? (await readTextIfExists(path.join(repoRoot, '.nvmrc')))?.trim()
    : undefined;
  const nodeVersionFile = fsFacts.files.has('.node-version')
    ? (await readTextIfExists(path.join(repoRoot, '.node-version')))?.trim()
    : undefined;

  return {
    hasPackageJson: packages.size > 0,
    rootPackage,
    packages,
    lockfiles,
    detectedPackageManager,
    nvmrcVersion,
    nodeVersionFile,
  };
}
