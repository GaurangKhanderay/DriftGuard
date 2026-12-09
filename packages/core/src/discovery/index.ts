import fg from 'fast-glob';
import ignore, { type Ignore } from 'ignore';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Config, InstructionTool } from '../types.js';

export const DEFAULT_INSTRUCTION_PATTERNS = [
  '**/AGENTS.md',
  '**/CLAUDE.md',
  '**/CLAUDE.local.md',
  '**/.claude/rules/**/*.md',
  '**/.cursor/rules/**/*.mdc',
  '**/.cursorrules',
  '**/.github/copilot-instructions.md',
  '**/.github/instructions/**/*.instructions.md',
  '**/GEMINI.md',
  '**/SKILL.md',
];

export const DEFAULT_EXCLUDE_PATTERNS = [
  '**/node_modules/**',
  '**/.git/**',
  '**/dist/**',
  '**/build/**',
  '**/coverage/**',
  '**/.next/**',
  '**/.nuxt/**',
  '**/target/**',
  '**/.venv/**',
  '**/venv/**',
];

export interface DiscoveredFile {
  path: string; // repo-relative POSIX path
  absolutePath: string;
  tool: InstructionTool;
  scopeDir: string; // repo-relative POSIX dir, '' for root
  byteSize: number;
}

export function normalizePosixPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.\//, '');
}

export function inferToolFromPath(relPath: string): InstructionTool {
  const norm = normalizePosixPath(relPath);
  const base = path.posix.basename(norm);

  if (base === 'AGENTS.md') return 'agents';
  if (base === 'CLAUDE.md' || base === 'CLAUDE.local.md' || norm.includes('.claude/rules/')) {
    return 'claude';
  }
  if (base === '.cursorrules' || norm.includes('.cursor/rules/')) {
    return 'cursor';
  }
  if (base === 'copilot-instructions.md' || norm.includes('.github/instructions/')) {
    return 'copilot';
  }
  if (base === 'GEMINI.md') return 'gemini';
  if (base === 'SKILL.md') return 'skill';
  return 'unknown';
}

export function inferScopeDir(relPath: string): string {
  const norm = normalizePosixPath(relPath);
  // Special directories whose scope is the parent of the config folder
  const specialPrefixes = ['.claude/rules/', '.cursor/rules/', '.github/instructions/'];
  for (const prefix of specialPrefixes) {
    const idx = norm.indexOf(prefix);
    if (idx !== -1) {
      const parent = norm.slice(0, idx).replace(/\/$/, '');
      return parent;
    }
  }
  if (norm === '.github/copilot-instructions.md') {
    return '';
  }
  const dir = path.posix.dirname(norm);
  return dir === '.' ? '' : dir;
}

async function loadGitignore(repoRoot: string): Promise<Ignore> {
  const createIgnore =
    (ignore as unknown as { default?: () => Ignore }).default ??
    (ignore as unknown as () => Ignore);
  const ig = createIgnore();
  try {
    const gitignorePath = path.join(repoRoot, '.gitignore');
    const content = await fs.readFile(gitignorePath, 'utf8');
    ig.add(content);
  } catch {
    // No .gitignore or unreadable
  }
  return ig;
}

export async function discoverInstructionFiles(
  repoRoot: string,
  config: Config
): Promise<DiscoveredFile[]> {
  const resolvedRoot = path.resolve(repoRoot);
  const includePatterns =
    config.files.include.length > 0 ? config.files.include : DEFAULT_INSTRUCTION_PATTERNS;
  const excludePatterns = [...DEFAULT_EXCLUDE_PATTERNS, ...config.files.exclude];

  const ig = await loadGitignore(resolvedRoot);

  const rawMatches = await fg(includePatterns, {
    cwd: resolvedRoot,
    ignore: excludePatterns,
    dot: true,
    onlyFiles: true,
    followSymbolicLinks: false,
    unique: true,
  });

  const seen = new Set<string>();
  const discovered: DiscoveredFile[] = [];

  for (const match of rawMatches.sort()) {
    const relPath = normalizePosixPath(match);
    if (seen.has(relPath)) continue;
    if (ig.ignores(relPath)) continue;

    const absPath = path.resolve(resolvedRoot, relPath);
    // Prevent path traversal outside repoRoot
    if (!absPath.startsWith(resolvedRoot + path.sep) && absPath !== resolvedRoot) {
      continue;
    }

    try {
      const stat = await fs.lstat(absPath);
      if (stat.isSymbolicLink() || !stat.isFile()) continue;
      if (stat.size > config.maxFileSizeBytes) continue;

      seen.add(relPath);
      discovered.push({
        path: relPath,
        absolutePath: absPath,
        tool: inferToolFromPath(relPath),
        scopeDir: inferScopeDir(relPath),
        byteSize: stat.size,
      });
    } catch {
      // Skip unreadable files
    }
  }

  return discovered;
}
