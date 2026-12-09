#!/usr/bin/env node
import { Command } from 'commander';
import { ENGINE_VERSION } from '@driftguard/core';
import { runCheckCommand } from './commands/check.js';

const program = new Command();

program
  .name('driftguard')
  .description('Deterministic, offline-first validator for AI coding agent instruction files')
  .version(ENGINE_VERSION);

program
  .command('check')
  .description('Validate instruction files against the current repository state')
  .option('-f, --format <format>', 'Output format (pretty, json, sarif, github)', 'pretty')
  .option('--no-color', 'Disable colored output')
  .option('-c, --config <path>', 'Path to .driftguard.yml configuration file')
  .option('--fail-on <level>', 'Minimum severity to fail on (error, warn, info, none)')
  .option('--cwd <dir>', 'Working directory to scan')
  .action(async (opts: {
    format: string;
    color: boolean;
    config?: string;
    failOn?: string;
    cwd?: string;
  }) => {
    const exitCode = await runCheckCommand(opts);
    process.exitCode = exitCode;
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 2;
});
