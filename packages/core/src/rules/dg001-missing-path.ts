import path from 'node:path';
import type { Finding, Rule, RuleContext } from '../types.js';

function pathExistsInFacts(candidate: string, context: RuleContext): boolean {
  const { files, directories, caseSensitive } = context.facts.filesystem;
  if (files.has(candidate) || directories.has(candidate)) return true;
  if (!caseSensitive) {
    const lower = candidate.toLowerCase();
    for (const f of files) {
      if (f.toLowerCase() === lower) return true;
    }
    for (const d of directories) {
      if (d.toLowerCase() === lower) return true;
    }
  }
  return false;
}

export const dg001MissingPath: Rule = {
  id: 'DG001',
  name: 'missing-path',
  description: 'Detect definitely nonexistent referenced files and directories.',
  defaultSeverity: 'error',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG001');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    const findings: Finding[] = [];

    for (const file of context.files) {
      const fileDir = path.posix.dirname(file.path) === '.' ? '' : path.posix.dirname(file.path);

      for (const claim of file.claims) {
        if (claim.kind !== 'path') continue;
        // Only flag high/medium confidence paths
        if (claim.confidence === 'low') continue;

        const norm = claim.normalized;
        // Check relative to repo root, fileDir, and scopeDir
        const candidates = [norm];
        if (fileDir) candidates.push(path.posix.normalize(path.posix.join(fileDir, norm)));
        if (file.scopeDir && file.scopeDir !== fileDir) {
          candidates.push(path.posix.normalize(path.posix.join(file.scopeDir, norm)));
        }

        const exists = candidates.some((c) => pathExistsInFacts(c, context));
        if (!exists) {
          claim.status = 'invalid';
          findings.push({
            ruleId: this.id,
            ruleName: this.name,
            severity,
            confidence: claim.confidence === 'high' ? 'error' : 'warning',
            message: `Referenced path "${claim.raw}" does not exist in the repository.`,
            file: file.path,
            line: claim.position.line,
            column: claim.position.column,
            hint: `Verify the path "${claim.raw}" or update ${file.path} if the file/directory was moved or removed.`,
          });
        } else {
          claim.status = 'verified';
        }
      }
    }

    return findings;
  },
};
