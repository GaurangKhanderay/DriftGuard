import type { Claim, ClaimConfidence, CommandPurpose, Position } from '../types.js';
import type { ParsedMarkdown } from '../parser/index.js';

const SHELL_LANGS = new Set([
  'sh',
  'bash',
  'zsh',
  'shell',
  'console',
  'powershell',
  'pwsh',
  'cmd',
  'bat',
  '',
]);

const KNOWN_RUNNERS = new Set([
  'npm',
  'pnpm',
  'yarn',
  'npx',
  'bun',
  'make',
  'mvn',
  './mvnw',
  'gradle',
  './gradlew',
  'pytest',
  'python',
  'python3',
  'cargo',
  'go',
  'docker',
]);

/**
 * Conservatively tokenize a shell line, respecting single and double quotes.
 * Returns null if quotes are unclosed or line contains complex shell constructs.
 */
export function tokenizeShellLine(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;

  // Skip lines with complex subshells, pipes, or redirections we shouldn't naively split
  if (trimmed.includes('$(') || trimmed.includes('`') || trimmed.includes('<<')) {
    return null;
  }

  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i]!;
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else if (ch === '\\' && quote === '"' && i + 1 < trimmed.length) {
        current += trimmed[++i];
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
    } else if (ch === '\\' && i + 1 < trimmed.length) {
      current += trimmed[++i];
    } else {
      current += ch;
    }
  }

  if (quote !== null) return null; // Unclosed quote
  if (current.length > 0) tokens.push(current);
  return tokens;
}

/**
 * Split a tokenized command on top-level `&&` or `;` only when safe.
 */
function splitCommandSegments(tokens: string[]): string[][] {
  const segments: string[][] = [];
  let current: string[] = [];
  for (const tok of tokens) {
    if (tok === '&&' || tok === ';') {
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
    } else {
      current.push(tok);
    }
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

export function inferCommandPurpose(runner: string, target?: string): CommandPurpose {
  const t = (target ?? '').toLowerCase();
  if (t === 'test' || t.startsWith('test:') || runner === 'pytest' || t === 'check') {
    return 'test';
  }
  if (t === 'build' || t.startsWith('build:') || t === 'compile' || t === 'package') {
    return 'build';
  }
  if (t === 'lint' || t.startsWith('lint:') || t === 'typecheck') {
    return 'lint';
  }
  if (t === 'dev' || t === 'start' || t === 'serve' || t === 'watch') {
    return 'dev';
  }
  if (t === 'format' || t === 'fmt' || t === 'prettier') {
    return 'format';
  }
  if (t === 'install' || t === 'ci' || t === 'i') {
    return 'install';
  }
  return 'other';
}

function parseCommandClaim(
  tokens: string[],
  raw: string,
  file: string,
  position: Position,
  context?: string
): Claim | null {
  if (tokens.length === 0) return null;

  // Strip leading `$ ` prompt if present
  let args = tokens;
  if (args[0] === '$' && args.length > 1) {
    args = args.slice(1);
  }

  const first = args[0]!;
  if (!KNOWN_RUNNERS.has(first)) return null;

  let runner = first;
  let target: string | undefined;

  if (first === 'docker' && args[1] === 'compose') {
    runner = 'docker compose';
    target = args[2];
  } else if (first === 'npm' || first === 'pnpm' || first === 'yarn' || first === 'bun') {
    const sub = args[1];
    if (sub === 'run' && args[2] && !args[2].startsWith('-')) {
      target = args[2];
    } else if (sub && !sub.startsWith('-')) {
      target = sub;
    }
  } else if (first === 'make') {
    // First non-flag argument is the target
    target = args.slice(1).find((a) => !a.startsWith('-'));
  } else if (first === 'mvn' || first === './mvnw' || first === 'gradle' || first === './gradlew') {
    target = args.slice(1).find((a) => !a.startsWith('-'));
  } else if (first === 'python' || first === 'python3') {
    if (args[1] === '-m' && args[2]) {
      target = args[2];
    } else if (args[1] && !args[1].startsWith('-')) {
      target = args[1];
    }
  } else {
    target = args[1];
  }

  const purpose = inferCommandPurpose(runner, target);

  return {
    raw,
    normalized: args.join(' '),
    kind: 'command',
    file,
    position,
    context,
    confidence: 'high',
    status: 'unverified',
    metadata: {
      runner,
      target,
      purpose,
      args,
      inCode: true,
    },
  };
}

const ILLUSTRATIVE_CONTEXT_REGEX =
  /\b(?:e\.g\.|for example|example:|such as|placeholder|hypothetical|sample|do not create|don't create|never create|avoid creating|if it exists|optional|will be created|creates?\s+a\s+new|new\s+file\s+in)\b/i;

function isIllustrativeContext(context?: string): boolean {
  if (!context) return false;
  return ILLUSTRATIVE_CONTEXT_REGEX.test(context);
}

const NODE_BUILTIN_SUBPATHS = new Set([
  'fs/promises',
  'path/posix',
  'path/win32',
  'stream/promises',
  'stream/consumers',
  'stream/web',
  'timers/promises',
  'dns/promises',
  'readline/promises',
  'util/types',
  'assert/strict',
  'inspector/promises',
]);

/**
 * Heuristic to detect if an inline code span looks like a repository file/directory path.
 */
function looksLikeRepoPath(
  value: string,
  context?: string
): { isPath: boolean; confidence: ClaimConfidence } {
  const v = value.trim();
  if (!v || v.length > 180) return { isPath: false, confidence: 'low' };
  // Exclude URLs, emails, flags, commands with spaces, globs, template vars, and code expressions
  if (
    v.includes('://') ||
    v.includes(' ') ||
    v.startsWith('-') ||
    v.startsWith('@') ||
    v.includes('*') ||
    v.includes('{') ||
    v.includes('$') ||
    v.includes('<') ||
    v.includes('>') ||
    v.includes('(') ||
    v.includes(')') ||
    v.includes("'") ||
    v.includes('"') ||
    NODE_BUILTIN_SUBPATHS.has(v)
  ) {
    return { isPath: false, confidence: 'low' };
  }

  // Must contain a slash or a known file extension
  const hasSlash = v.includes('/');
  const hasKnownExt = /\.(ts|tsx|js|jsx|mjs|cjs|json|ya?ml|md|mdx|py|java|kt|kts|go|rs|toml|xml|gradle|sh|txt)$/i.test(
    v
  );

  if (!hasSlash && !hasKnownExt) {
    return { isPath: false, confidence: 'low' };
  }

  // Exclude things like `v1.2.3` or `node:fs`
  if (/^v?\d+\.\d+/.test(v) || v.startsWith('node:')) {
    return { isPath: false, confidence: 'low' };
  }

  // Exclude relative parent traversals that look like examples
  if (v === './' || v === '../' || v === '/') {
    return { isPath: false, confidence: 'low' };
  }

  const confidence: ClaimConfidence = hasSlash && hasKnownExt ? 'high' : 'medium';

  // If the surrounding prose clearly indicates an example, hypothetical, or negative instruction,
  // downgrade to 'low' so DG001 does not emit false positives.
  if (isIllustrativeContext(context)) {
    return { isPath: true, confidence: 'low' };
  }

  return {
    isPath: true,
    confidence,
  };
}

const NODE_VERSION_REGEX = /\bNode(?:\.js)?\s*(?:v|version\s*)?(\d{2}(?:\.\d+)?(?:\.\d+)?)\b/i;
const JAVA_VERSION_REGEX = /\bJava\s*(?:version\s*)?(\d{1,2}(?:\.\d+)?)\b/i;
const PYTHON_VERSION_REGEX = /\bPython\s*(?:version\s*)?(3\.\d{1,2}(?:\.\d+)?)\b/i;

export function extractClaims(parsed: ParsedMarkdown, file: string): Claim[] {
  const claims: Claim[] = [];

  // 1. Cursor globs from frontmatter
  if (parsed.frontmatter?.globs && Array.isArray(parsed.frontmatter.globs)) {
    for (const glob of parsed.frontmatter.globs) {
      if (typeof glob === 'string' && glob.trim()) {
        claims.push({
          raw: glob,
          normalized: glob.trim(),
          kind: 'cursor-glob',
          file,
          position: { line: parsed.frontmatterStartLine ?? 1, column: 1 },
          confidence: 'high',
          status: 'unverified',
        });
      }
    }
  }

  // 2. Fenced code blocks -> commands
  for (const block of parsed.codeBlocks) {
    const lang = (block.lang ?? '').toLowerCase();
    if (!SHELL_LANGS.has(lang)) continue;

    const lines = block.value.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? '';
      const tokens = tokenizeShellLine(line);
      if (!tokens) continue;

      const segments = splitCommandSegments(tokens);
      for (const seg of segments) {
        const claim = parseCommandClaim(
          seg,
          line.trim(),
          file,
          {
            line: block.position.line + 1 + i,
            column: 1,
          },
          `code block (${lang || 'shell'})`
        );
        if (claim) {
          claims.push(claim);
        }
      }
    }
  }

  // 3. Inline code -> commands or paths
  for (const ic of parsed.inlineCodes) {
    const val = ic.value.trim();
    if (!val) continue;

    const tokens = tokenizeShellLine(val);
    if (tokens && tokens.length > 0 && KNOWN_RUNNERS.has(tokens[0]!)) {
      const claim = parseCommandClaim(tokens, val, file, ic.position, ic.context);
      if (claim) {
        claims.push(claim);
        continue;
      }
    }

    const pathCheck = looksLikeRepoPath(val, ic.context);
    if (pathCheck.isPath) {
      claims.push({
        raw: val,
        normalized: val.replace(/^\.\//, '').replace(/\/$/, ''),
        kind: 'path',
        file,
        position: ic.position,
        context: ic.context,
        confidence: pathCheck.confidence,
        status: 'unverified',
        metadata: { inCode: true },
      });
    }
  }

  // 4. Markdown links
  for (const link of parsed.links) {
    const url = link.url.trim();
    if (!url) continue;
    // Skip external URLs, mailto, anchors-only
    if (
      /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url) ||
      url.startsWith('#') ||
      url.startsWith('//')
    ) {
      continue;
    }

    const [pathPart] = url.split('#');
    if (!pathPart) continue;

    claims.push({
      raw: url,
      normalized: pathPart,
      kind: 'markdown-link',
      file,
      position: link.position,
      confidence: 'high',
      status: 'unverified',
      metadata: { linkText: link.text },
    });
  }

  // 5. Runtime versions in inline code or headings/prose (conservative)
  for (const ic of parsed.inlineCodes) {
    const text = ic.context ?? ic.value;
    const nodeMatch = NODE_VERSION_REGEX.exec(text);
    if (nodeMatch?.[1]) {
      claims.push({
        raw: nodeMatch[0],
        normalized: nodeMatch[1],
        kind: 'runtime-version',
        file,
        position: ic.position,
        context: ic.context,
        confidence: 'medium',
        status: 'unverified',
        metadata: { runtime: 'node', version: nodeMatch[1] },
      });
    }
    const javaMatch = JAVA_VERSION_REGEX.exec(text);
    if (javaMatch?.[1]) {
      claims.push({
        raw: javaMatch[0],
        normalized: javaMatch[1],
        kind: 'runtime-version',
        file,
        position: ic.position,
        context: ic.context,
        confidence: 'medium',
        status: 'unverified',
        metadata: { runtime: 'java', version: javaMatch[1] },
      });
    }
    const pyMatch = PYTHON_VERSION_REGEX.exec(text);
    if (pyMatch?.[1]) {
      claims.push({
        raw: pyMatch[0],
        normalized: pyMatch[1],
        kind: 'runtime-version',
        file,
        position: ic.position,
        context: ic.context,
        confidence: 'medium',
        status: 'unverified',
        metadata: { runtime: 'python', version: pyMatch[1] },
      });
    }
  }

  return claims;
}
