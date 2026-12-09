import type { Finding, Rule, RuleContext } from '../types.js';

function extractMajorVersion(versionStr: string): number | null {
  const m = /(\d+)/.exec(versionStr.replace(/^v/i, ''));
  return m?.[1] ? Number.parseInt(m[1], 10) : null;
}

export const dg004VersionMismatch: Rule = {
  id: 'DG004',
  name: 'version-mismatch',
  description: 'Compare stated Node.js, Java, and Python versions against relevant repository configuration.',
  defaultSeverity: 'warn',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG004');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    const findings: Finding[] = [];
    const { node, maven, python } = context.facts;

    const repoNodeRaw = node.nvmrcVersion ?? node.nodeVersionFile ?? node.rootPackage?.engines?.node;
    const repoNodeMajor = repoNodeRaw ? extractMajorVersion(repoNodeRaw) : null;

    const repoJavaRaw = maven.compilerRelease ?? maven.javaVersion;
    const repoJavaMajor = repoJavaRaw ? extractMajorVersion(repoJavaRaw) : null;

    const repoPythonRaw = python.requiresPython;

    for (const file of context.files) {
      for (const claim of file.claims) {
        if (claim.kind !== 'runtime-version') continue;
        const runtime = claim.metadata?.runtime;
        const claimedVersion = claim.metadata?.version;
        if (!runtime || !claimedVersion) continue;

        if (runtime === 'node' && repoNodeMajor !== null) {
          const claimedMajor = extractMajorVersion(claimedVersion);
          if (claimedMajor !== null && claimedMajor !== repoNodeMajor) {
            claim.status = 'invalid';
            findings.push({
              ruleId: this.id,
              ruleName: this.name,
              severity,
              message: `Stated Node.js version "${claimedVersion}" conflicts with repository configuration (${repoNodeRaw}).`,
              file: file.path,
              line: claim.position.line,
              column: claim.position.column,
              hint: `Align the Node.js version in ${file.path} with ${repoNodeRaw}.`,
            });
          } else {
            claim.status = 'verified';
          }
        } else if (runtime === 'java' && repoJavaMajor !== null) {
          const claimedMajor = extractMajorVersion(claimedVersion);
          if (claimedMajor !== null && claimedMajor !== repoJavaMajor) {
            claim.status = 'invalid';
            findings.push({
              ruleId: this.id,
              ruleName: this.name,
              severity,
              message: `Stated Java version "${claimedVersion}" conflicts with pom.xml configuration (${repoJavaRaw}).`,
              file: file.path,
              line: claim.position.line,
              column: claim.position.column,
              hint: `Align the Java version in ${file.path} with ${repoJavaRaw}.`,
            });
          } else {
            claim.status = 'verified';
          }
        } else if (runtime === 'python' && repoPythonRaw) {
          // Simple major.minor check if repo specifies >=3.11 or ==3.11
          const claimedMinor = /^(\d+\.\d+)/.exec(claimedVersion)?.[1];
          const repoMinor = /(\d+\.\d+)/.exec(repoPythonRaw)?.[1];
          if (claimedMinor && repoMinor && claimedMinor !== repoMinor && repoPythonRaw.includes('==')) {
            claim.status = 'invalid';
            findings.push({
              ruleId: this.id,
              ruleName: this.name,
              severity,
              message: `Stated Python version "${claimedVersion}" conflicts with pyproject.toml (${repoPythonRaw}).`,
              file: file.path,
              line: claim.position.line,
              column: claim.position.column,
              hint: `Align the Python version in ${file.path} with ${repoPythonRaw}.`,
            });
          }
        }
      }
    }

    return findings;
  },
};
