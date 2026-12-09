import fs from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'zod';
import type { Config, RuleConfig, RuleId } from './types.js';

const SeverityOrOffSchema = z.enum(['error', 'warn', 'info', 'off']);
const SeveritySchema = z.enum(['error', 'warn', 'info']);

const RuleConfigObjectSchema = z
  .object({
    severity: SeverityOrOffSchema.optional(),
    maxLines: z.number().int().positive().optional(),
    maxBytes: z.number().int().positive().optional(),
  })
  .passthrough();

const ConfigFileSchema = z.object({
  files: z
    .object({
      include: z.array(z.string()).optional(),
      exclude: z.array(z.string()).optional(),
    })
    .optional(),
  rules: z.record(z.string(), z.union([RuleConfigObjectSchema, z.literal('off')])).optional(),
  failOn: z.enum(['error', 'warn', 'info', 'none']).optional(),
  maxFileSizeBytes: z.number().int().positive().optional(),
});

export const DEFAULT_CONFIG: Config = {
  files: {
    include: [],
    exclude: [],
  },
  rules: {},
  failOn: 'error',
  maxFileSizeBytes: 512 * 1024, // 512 KiB
};

export async function loadConfig(repoRoot: string, configPath?: string): Promise<Config> {
  const candidates = configPath
    ? [path.resolve(repoRoot, configPath)]
    : [
        path.join(repoRoot, '.driftguard.yml'),
        path.join(repoRoot, '.driftguard.yaml'),
      ];

  let rawContent: string | undefined;
  let foundPath: string | undefined;

  for (const candidate of candidates) {
    try {
      rawContent = await fs.readFile(candidate, 'utf8');
      foundPath = candidate;
      break;
    } catch {
      // Not found
    }
  }

  if (!rawContent) {
    if (configPath) {
      throw new Error(`Configuration file not found: ${configPath}`);
    }
    return { ...DEFAULT_CONFIG, files: { ...DEFAULT_CONFIG.files }, rules: {} };
  }

  let parsedYaml: unknown;
  try {
    parsedYaml = YAML.parse(rawContent) ?? {};
  } catch (err) {
    throw new Error(
      `Invalid YAML in ${foundPath}: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const result = ConfigFileSchema.safeParse(parsedYaml);
  if (!result.success) {
    throw new Error(
      `Invalid configuration in ${foundPath}: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`
    );
  }

  const data = result.data;
  const rules: Partial<Record<RuleId, RuleConfig | 'off'>> = {};
  if (data.rules) {
    for (const [k, v] of Object.entries(data.rules)) {
      rules[k as RuleId] = v;
    }
  }

  return {
    files: {
      include: data.files?.include ?? [],
      exclude: data.files?.exclude ?? [],
    },
    rules,
    failOn: data.failOn ?? DEFAULT_CONFIG.failOn,
    maxFileSizeBytes: data.maxFileSizeBytes ?? DEFAULT_CONFIG.maxFileSizeBytes,
  };
}

export function isSeverityAtOrAbove(
  severity: z.infer<typeof SeveritySchema>,
  threshold: Config['failOn']
): boolean {
  if (threshold === 'none') return false;
  const rank: Record<string, number> = { info: 1, warn: 2, error: 3 };
  return (rank[severity] ?? 0) >= (rank[threshold] ?? 3);
}
