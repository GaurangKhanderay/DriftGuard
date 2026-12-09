import type { Finding, NodePackageInfo, Rule, RuleContext } from '../types.js';

const BUILTIN_NODE_SUBCOMMANDS = new Set([
  'install',
  'i',
  'ci',
  'add',
  'remove',
  'rm',
  'uninstall',
  'update',
  'up',
  'upgrade',
  'init',
  'exec',
  'dlx',
  'create',
  'publish',
  'pack',
  'link',
  'unlink',
  'audit',
  'outdated',
  'list',
  'ls',
  'why',
  'info',
  'view',
  'config',
  'login',
  'logout',
  'whoami',
  'version',
  'run',
  'help',
  'store',
  'cache',
  'prune',
  'dedupe',
  'approve-builds',
]);

function findPackageForScope(
  scopeDir: string,
  packages: Map<string, NodePackageInfo>
): NodePackageInfo | undefined {
  let current = scopeDir;
  while (true) {
    const pkg = packages.get(current);
    if (pkg) return pkg;
    if (!current) break;
    const idx = current.lastIndexOf('/');
    current = idx === -1 ? '' : current.slice(0, idx);
  }
  return undefined;
}

export const dg002UnknownScript: Rule = {
  id: 'DG002',
  name: 'unknown-script',
  description: 'Detect definitely undefined package scripts, Make targets, and supported command targets.',
  defaultSeverity: 'error',

  run(context: RuleContext): Finding[] {
    const cfg = context.getRuleConfig('DG002');
    if (cfg.severity === 'off') return [];
    const severity = cfg.severity ?? this.defaultSeverity;

    const findings: Finding[] = [];
    const { node, make, maven, gradle } = context.facts;

    for (const file of context.files) {
      for (const claim of file.claims) {
        if (claim.kind !== 'command') continue;
        const runner = claim.metadata?.runner;
        const target = claim.metadata?.target;
        if (!runner || !target) continue;

        // 1. Node package managers
        if (runner === 'npm' || runner === 'pnpm' || runner === 'yarn' || runner === 'bun') {
          if (BUILTIN_NODE_SUBCOMMANDS.has(target)) {
            claim.status = 'verified';
            continue;
          }
          // Skip recursive workspace commands like `pnpm -r build` (target `-r` already filtered, but just in case)
          if (claim.metadata?.args?.includes('-r') || claim.metadata?.args?.includes('--recursive')) {
            claim.status = 'could-not-verify';
            continue;
          }

          const pkg = findPackageForScope(file.scopeDir, node.packages);
          if (!pkg) {
            claim.status = 'could-not-verify';
            continue;
          }

          if (Object.prototype.hasOwnProperty.call(pkg.scripts, target)) {
            claim.status = 'verified';
          } else {
            claim.status = 'invalid';
            const pkgLoc = pkg.dir ? `${pkg.dir}/package.json` : 'package.json';
            findings.push({
              ruleId: this.id,
              ruleName: this.name,
              severity,
              message: `Command "${claim.raw}" references script "${target}", which is not defined in ${pkgLoc}.`,
              file: file.path,
              line: claim.position.line,
              column: claim.position.column,
              hint: `Add "${target}" to ${pkgLoc} "scripts" or update the command in ${file.path}.`,
            });
          }
          continue;
        }

        // 2. Make targets
        if (runner === 'make') {
          const targets = make.targetsByDir.get(file.scopeDir) ?? make.targetsByDir.get('');
          if (!targets) {
            claim.status = 'could-not-verify';
            continue;
          }
          if (targets.has(target)) {
            claim.status = 'verified';
          } else {
            claim.status = 'invalid';
            findings.push({
              ruleId: this.id,
              ruleName: this.name,
              severity,
              message: `Command "${claim.raw}" references Make target "${target}", which was not found in Makefile.`,
              file: file.path,
              line: claim.position.line,
              column: claim.position.column,
              hint: `Define target "${target}" in Makefile or update ${file.path}.`,
            });
          }
          continue;
        }

        // 3. Maven lifecycle phases
        if (runner === 'mvn' || runner === './mvnw') {
          if (!maven.hasPom) {
            claim.status = 'could-not-verify';
            continue;
          }
          // Plugin goals like `spring-boot:run` or `spotless:check` cannot be verified offline without plugins
          if (target.includes(':')) {
            claim.status = 'could-not-verify';
            continue;
          }
          if (maven.lifecyclePhases.has(target)) {
            claim.status = 'verified';
          } else {
            claim.status = 'invalid';
            findings.push({
              ruleId: this.id,
              ruleName: this.name,
              severity,
              message: `Command "${claim.raw}" references unknown Maven lifecycle phase "${target}".`,
              file: file.path,
              line: claim.position.line,
              column: claim.position.column,
              hint: `Use a standard Maven lifecycle phase (e.g. test, package, verify) or a plugin goal.`,
            });
          }
          continue;
        }

        // 4. Gradle tasks
        if (runner === 'gradle' || runner === './gradlew') {
          if (!gradle.hasBuildGradle) {
            claim.status = 'could-not-verify';
            continue;
          }
          // Subproject-qualified tasks like `:app:test`
          const normalizedTask = target.includes(':') ? target.split(':').pop() ?? target : target;
          if (gradle.tasks.has(normalizedTask)) {
            claim.status = 'verified';
          } else {
            // Conservative: Gradle plugins can register tasks dynamically
            claim.status = 'could-not-verify';
          }
        }
      }
    }

    return findings;
  },
};
