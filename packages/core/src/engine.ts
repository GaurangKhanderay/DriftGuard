import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  Config,
  Finding,
  InstructionFile,
  RuleConfig,
  RuleContext,
  RuleId,
  ScanResult,
  Suppression,
} from './types.js';
import { loadConfig } from './config.js';
import { discoverInstructionFiles } from './discovery/index.js';
import { parseMarkdown } from './parser/index.js';
import { extractClaims } from './extraction/index.js';
import { collectRepoFacts } from './facts/index.js';
import { ALL_RULES } from './rules/index.js';

export const ENGINE_VERSION = '0.1.0';

function isSuppressed(finding: Finding, suppressions: Suppression[]): boolean {
  for (const sup of suppressions) {
    const matchesRule = sup.ruleIds.includes('*') || sup.ruleIds.includes(finding.ruleId);
    if (!matchesRule) continue;

    if (sup.scope === 'file') return true;
    if (sup.scope === 'next-line' && (finding.line === sup.line + 1 || finding.line === sup.line)) {
      return true;
    }
  }
  return false;
}

export interface ScanOptions {
  configPath?: string;
  config?: Config;
}

export async function runScan(repoRoot: string, options: ScanOptions = {}): Promise<ScanResult> {
  const startTime = Date.now();
  const resolvedRoot = path.resolve(repoRoot);
  const config = options.config ?? (await loadConfig(resolvedRoot, options.configPath));

  const [discovered, facts] = await Promise.all([
    discoverInstructionFiles(resolvedRoot, config),
    collectRepoFacts(resolvedRoot),
  ]);

  const files: InstructionFile[] = [];

  for (const d of discovered) {
    try {
      const content = await fs.readFile(d.absolutePath, 'utf8');
      const parsed = parseMarkdown(content);
      const claims = extractClaims(parsed, d.path);

      files.push({
        path: d.path,
        absolutePath: d.absolutePath,
        tool: d.tool,
        scopeDir: d.scopeDir,
        content,
        lineCount: parsed.lineCount,
        byteSize: d.byteSize,
        frontmatter: parsed.frontmatter,
        claims,
        suppressions: parsed.suppressions,
      });
    } catch {
      // Skip unreadable file
    }
  }

  const getRuleConfig = (ruleId: RuleId): RuleConfig => {
    const raw = config.rules[ruleId];
    if (!raw) return {};
    if (raw === 'off') return { severity: 'off' };
    return raw;
  };

  const context: RuleContext = {
    repoRoot: resolvedRoot,
    files,
    facts,
    config,
    getRuleConfig,
  };

  const allFindings: Finding[] = [];
  for (const rule of ALL_RULES) {
    const ruleFindings = rule.run(context);
    allFindings.push(...ruleFindings);
  }

  const fileMap = new Map(files.map((f) => [f.path, f]));
  const findings: Finding[] = [];
  const suppressedFindings: Finding[] = [];

  for (const f of allFindings) {
    if (!f.confidence) {
      f.confidence = f.severity === 'error' ? 'error' : 'warning';
    }
    const instrFile = fileMap.get(f.file);
    if (instrFile && isSuppressed(f, instrFile.suppressions)) {
      suppressedFindings.push(f);
    } else {
      findings.push(f);
    }
  }

  // Deterministic sort: file, line, column, ruleId
  findings.sort((a, b) => {
    if (a.file !== b.file) return a.file.localeCompare(b.file);
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    return a.ruleId.localeCompare(b.ruleId);
  });

  const errors = findings.filter((f) => f.severity === 'error').length;
  const warnings = findings.filter((f) => f.severity === 'warn').length;
  const infos = findings.filter((f) => f.severity === 'info').length;
  const claimsExtracted = files.reduce((sum, f) => sum + f.claims.length, 0);

  return {
    version: ENGINE_VERSION,
    repoRoot: resolvedRoot,
    files,
    findings,
    suppressedFindings,
    summary: {
      filesScanned: files.length,
      claimsExtracted,
      errors,
      warnings,
      infos,
      suppressed: suppressedFindings.length,
      durationMs: Date.now() - startTime,
    },
  };
}
