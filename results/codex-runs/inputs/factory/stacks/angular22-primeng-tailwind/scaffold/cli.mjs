#!/usr/bin/env node
// Usage:
//   node scaffold/cli.mjs <tpl-name> [--name <kebab>] [--feature <kebab>] [--variant <v>] [--values A,B]
//                         --prefix <prefix> [--app src/app] [--dry-run] [--no-format]
// Run from the product's frontend root so its Prettier config formats the new files.
// Prints one JSON object: { template, variant, created[], kept[], next[] } or { error }.
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { scaffold, ScaffoldError } from './engine.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string' },
    feature: { type: 'string' },
    variant: { type: 'string' },
    values: { type: 'string' },
    prefix: { type: 'string', default: process.env.FACTORY_PREFIX },
    app: { type: 'string', default: 'src/app' },
    'dry-run': { type: 'boolean', default: false },
    'no-format': { type: 'boolean', default: false },
  },
});

try {
  if (positionals.length !== 1) throw new ScaffoldError('exactly one template name is required');
  const result = scaffold(positionals[0], {
    name: values.name,
    feature: values.feature,
    variant: values.variant,
    values: values.values
      ?.split(',')
      .map(v => v.trim())
      .filter(Boolean),
    prefix: values.prefix,
    appDir: resolve(values.app),
    dryRun: values['dry-run'],
  });
  // Formatting depends on the expanded names, so it happens after expansion with the
  // project's own Prettier (and its Tailwind class sorting), never by hand.
  const prettier = join(process.cwd(), 'node_modules', '.bin', 'prettier');
  if (!values['dry-run'] && !values['no-format'] && existsSync(prettier) && result.created.length)
    execFileSync(
      prettier,
      ['--write', ...result.created.map(file => join(resolve(values.app), file))],
      {
        stdio: 'ignore',
      }
    );
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
} catch (error) {
  if (!(error instanceof ScaffoldError)) throw error;
  process.stdout.write(`${JSON.stringify({ error: error.message })}\n`);
  process.exit(2);
}
