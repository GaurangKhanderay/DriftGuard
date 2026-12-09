export type Severity = 'error' | 'warn' | 'info';

export type FindingConfidence = 'error' | 'warning' | 'unverified';

export type RuleId =
  | 'DG001'
  | 'DG002'
  | 'DG003'
  | 'DG004'
  | 'DG005'
  | 'DG006'
  | 'DG007'
  | 'DG008'
  | 'DG009';

export interface Position {
  line: number; // 1-based
  column: number; // 1-based
  endLine?: number;
  endColumn?: number;
}

export type ClaimKind =
  | 'command'
  | 'path'
  | 'runtime-version'
  | 'markdown-link'
  | 'cursor-glob';

export type ClaimConfidence = 'high' | 'medium' | 'low';

export type VerificationStatus = 'unverified' | 'verified' | 'invalid' | 'could-not-verify';

export type CommandPurpose =
  | 'test'
  | 'build'
  | 'lint'
  | 'dev'
  | 'format'
  | 'install'
  | 'other';

export interface ClaimMetadata {
  /** For commands: detected runner (npm, pnpm, yarn, make, mvn, gradle, python, etc.) */
  runner?: string;
  /** For commands: subcommand or script/target name */
  target?: string;
  /** For commands: inferred purpose */
  purpose?: CommandPurpose;
  /** For commands: full argv tokens if parsed safely */
  args?: string[];
  /** For runtime-version: runtime name (node, java, python) */
  runtime?: 'node' | 'java' | 'python';
  /** For runtime-version: parsed version string */
  version?: string;
  /** For markdown-link: link text */
  linkText?: string;
  /** Whether the claim was inside a fenced code block or inline code */
  inCode?: boolean;
}

export interface Claim {
  raw: string;
  normalized: string;
  kind: ClaimKind;
  file: string; // repo-relative path
  position: Position;
  context?: string;
  confidence: ClaimConfidence;
  status: VerificationStatus;
  metadata?: ClaimMetadata;
}

export type InstructionTool =
  | 'agents'
  | 'claude'
  | 'cursor'
  | 'copilot'
  | 'gemini'
  | 'skill'
  | 'unknown';

export interface InstructionFrontmatter {
  description?: string;
  globs?: string[];
  alwaysApply?: boolean;
  [key: string]: unknown;
}

export interface InstructionFile {
  /** Repository-relative POSIX path */
  path: string;
  /** Absolute filesystem path */
  absolutePath: string;
  /** Tool this instruction file belongs to */
  tool: InstructionTool;
  /** Directory scope (repo-relative POSIX directory, '' for root) */
  scopeDir: string;
  /** Raw file content */
  content: string;
  /** Line count */
  lineCount: number;
  /** Byte size */
  byteSize: number;
  /** Parsed YAML frontmatter if present (e.g. .mdc files) */
  frontmatter?: InstructionFrontmatter;
  /** Extracted claims */
  claims: Claim[];
  /** Inline suppressions found in this file */
  suppressions: Suppression[];
}

export interface TextEdit {
  file: string;
  position: Position;
  newText: string;
}

export interface RelatedLocation {
  file: string;
  line: number;
  column: number;
  message?: string;
}

export interface Finding {
  ruleId: RuleId;
  ruleName: string;
  severity: Severity;
  confidence?: FindingConfidence;
  message: string;
  file: string;
  line: number;
  column: number;
  hint?: string;
  relatedLocations?: RelatedLocation[];
  edits?: TextEdit[];
}

export interface Suppression {
  ruleIds: string[]; // '*' for all rules, or specific rule IDs like 'DG001'
  line: number; // line where the comment appears
  scope: 'next-line' | 'file' | 'block-start' | 'block-end';
}

export interface NodePackageInfo {
  /** Repo-relative directory of this package.json ('' for root) */
  dir: string;
  name?: string;
  scripts: Record<string, string>;
  packageManager?: string;
  engines?: {
    node?: string;
    npm?: string;
    pnpm?: string;
    yarn?: string;
  };
}

export interface NodeFacts {
  hasPackageJson: boolean;
  rootPackage?: NodePackageInfo;
  packages: Map<string, NodePackageInfo>; // keyed by dir ('' for root)
  lockfiles: {
    pnpm: boolean;
    yarn: boolean;
    npm: boolean;
    bun: boolean;
  };
  detectedPackageManager?: 'pnpm' | 'yarn' | 'npm' | 'bun';
  nvmrcVersion?: string;
  nodeVersionFile?: string;
}

export interface MakeFacts {
  hasMakefile: boolean;
  makefiles: string[]; // repo-relative paths
  targetsByDir: Map<string, Set<string>>; // keyed by dir
  phonyTargetsByDir: Map<string, Set<string>>;
}

export interface MavenFacts {
  hasPom: boolean;
  hasWrapper: boolean;
  hasWrapperCmd: boolean;
  javaVersion?: string;
  compilerRelease?: string;
  modules: string[];
  lifecyclePhases: Set<string>;
}

export interface GradleFacts {
  hasBuildGradle: boolean;
  hasSettingsGradle: boolean;
  hasWrapper: boolean;
  hasWrapperBat: boolean;
  tasks: Set<string>;
}

export interface PythonFacts {
  hasPyproject: boolean;
  hasTox: boolean;
  hasNox: boolean;
  hasPytestIni: boolean;
  scripts: Record<string, string>;
  requiresPython?: string;
}

export interface FilesystemFacts {
  rootDir: string;
  files: Set<string>; // repo-relative POSIX paths
  directories: Set<string>; // repo-relative POSIX paths ('' for root)
  caseSensitive: boolean;
}

export interface RepoFacts {
  rootDir: string;
  filesystem: FilesystemFacts;
  node: NodeFacts;
  make: MakeFacts;
  maven: MavenFacts;
  gradle: GradleFacts;
  python: PythonFacts;
}

export interface RuleConfig {
  severity?: Severity | 'off';
  maxLines?: number;
  maxBytes?: number;
  [key: string]: unknown;
}

export interface Config {
  files: {
    include: string[];
    exclude: string[];
  };
  rules: Partial<Record<RuleId, RuleConfig | 'off'>>;
  failOn: Severity | 'none';
  maxFileSizeBytes: number;
}

export interface RuleContext {
  repoRoot: string;
  files: InstructionFile[];
  facts: RepoFacts;
  config: Config;
  getRuleConfig(ruleId: RuleId): RuleConfig;
}

export interface Rule {
  id: RuleId;
  name: string;
  description: string;
  defaultSeverity: Severity;
  run(context: RuleContext): Finding[];
}

export interface ScanSummary {
  filesScanned: number;
  claimsExtracted: number;
  errors: number;
  warnings: number;
  infos: number;
  suppressed: number;
  durationMs: number;
}

export interface ScanResult {
  version: string;
  repoRoot: string;
  files: InstructionFile[];
  findings: Finding[];
  suppressedFindings: Finding[];
  summary: ScanSummary;
}
