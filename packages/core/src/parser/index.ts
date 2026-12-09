import { unified } from 'unified';
import remarkParse from 'remark-parse';
import { visit } from 'unist-util-visit';
import YAML from 'yaml';
import type { Root, Code, InlineCode, Link, Heading, Paragraph, ListItem, Html } from 'mdast';
import type { InstructionFrontmatter, Position, Suppression } from '../types.js';

export interface ParsedCodeBlock {
  lang?: string;
  value: string;
  position: Position;
}

export interface ParsedInlineCode {
  value: string;
  position: Position;
  context?: string;
}

export interface ParsedLink {
  url: string;
  text: string;
  position: Position;
}

export interface ParsedHeading {
  depth: number;
  text: string;
  position: Position;
}

export interface ParsedMarkdown {
  ast: Root;
  frontmatter?: InstructionFrontmatter;
  frontmatterStartLine?: number;
  bodyStartLine: number;
  codeBlocks: ParsedCodeBlock[];
  inlineCodes: ParsedInlineCode[];
  links: ParsedLink[];
  headings: ParsedHeading[];
  suppressions: Suppression[];
  lineCount: number;
}

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const SUPPRESSION_REGEX =
  /<!--\s*driftguard-ignore(-file|-next-line)?(?:\s+([A-Za-z0-9_,\s*]+))?\s*-->/g;

function extractNodeText(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as { value?: string; children?: unknown[] };
  if (typeof n.value === 'string') return n.value;
  if (Array.isArray(n.children)) {
    return n.children.map(extractNodeText).join('');
  }
  return '';
}

function parseSuppressions(content: string): Suppression[] {
  const suppressions: Suppression[] = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i] ?? '';
    SUPPRESSION_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = SUPPRESSION_REGEX.exec(lineText)) !== null) {
      const modifier = match[1];
      const rulesRaw = match[2]?.trim();
      const ruleIds = rulesRaw
        ? rulesRaw
            .split(/[\s,]+/)
            .map((r) => r.trim().toUpperCase())
            .filter(Boolean)
        : ['*'];

      const scope: Suppression['scope'] =
        modifier === '-file' ? 'file' : 'next-line';

      suppressions.push({
        ruleIds,
        line: i + 1,
        scope,
      });
    }
  }

  return suppressions;
}

export function parseMarkdown(content: string): ParsedMarkdown {
  const lines = content.split(/\r?\n/);
  const lineCount = lines.length;

  let frontmatter: InstructionFrontmatter | undefined;
  let frontmatterStartLine: number | undefined;
  let bodyStartLine = 1;
  let bodyContent = content;

  const fmMatch = FRONTMATTER_REGEX.exec(content);
  if (fmMatch && fmMatch[1] !== undefined) {
    try {
      const parsed = YAML.parse(fmMatch[1]);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        frontmatter = parsed as InstructionFrontmatter;
        // Normalize globs if it's a comma-separated string or array
        if (typeof frontmatter.globs === 'string') {
          frontmatter.globs = (frontmatter.globs as string)
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean);
        }
      }
    } catch {
      // Invalid YAML frontmatter: ignore gracefully
    }
    const fmLines = fmMatch[0].split(/\r?\n/).length - 1;
    frontmatterStartLine = 1;
    bodyStartLine = 1 + fmLines;
    bodyContent = content.slice(fmMatch[0].length);
  }

  const ast = unified().use(remarkParse).parse(bodyContent) as Root;
  const lineOffset = bodyStartLine - 1;

  const codeBlocks: ParsedCodeBlock[] = [];
  const inlineCodes: ParsedInlineCode[] = [];
  const links: ParsedLink[] = [];
  const headings: ParsedHeading[] = [];

  const toPos = (pos?: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  }): Position => ({
    line: (pos?.start.line ?? 1) + lineOffset,
    column: pos?.start.column ?? 1,
    endLine: pos?.end.line !== undefined ? pos.end.line + lineOffset : undefined,
    endColumn: pos?.end.column,
  });

  visit(ast, (node, _index, parent) => {
    if (node.type === 'code') {
      const c = node as Code;
      codeBlocks.push({
        lang: c.lang ?? undefined,
        value: c.value,
        position: toPos(c.position),
      });
    } else if (node.type === 'inlineCode') {
      const ic = node as InlineCode;
      let context: string | undefined;
      if (parent && (parent.type === 'paragraph' || parent.type === 'listItem' || parent.type === 'heading')) {
        context = extractNodeText(parent as Paragraph | ListItem | Heading).slice(0, 2000);
      }
      inlineCodes.push({
        value: ic.value,
        position: toPos(ic.position),
        context,
      });
    } else if (node.type === 'link') {
      const l = node as Link;
      links.push({
        url: l.url,
        text: extractNodeText(l),
        position: toPos(l.position),
      });
    } else if (node.type === 'heading') {
      const h = node as Heading;
      headings.push({
        depth: h.depth,
        text: extractNodeText(h),
        position: toPos(h.position),
      });
    } else if (node.type === 'html') {
      // HTML comments are also scanned by parseSuppressions
      void (node as Html);
    }
  });

  const suppressions = parseSuppressions(content);

  return {
    ast,
    frontmatter,
    frontmatterStartLine,
    bodyStartLine,
    codeBlocks,
    inlineCodes,
    links,
    headings,
    suppressions,
    lineCount,
  };
}
