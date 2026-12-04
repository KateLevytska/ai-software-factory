// Writes (or with --check, verifies) the files generated from the product's variables, or with
// --docs the values table of the skill factory-defaults and the font list of the skill brand-design:
//
//   node --experimental-transform-types apps/orchestrator/src/variables/generate.ts \
//     --root workspace/hotel-booking-app --domain booking [--check]
//   node --experimental-transform-types apps/orchestrator/src/variables/generate.ts --docs [--check]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { DEFAULTS_SKILL, placeValuesBlock, renderValuesBlock } from './defaults-doc.ts';
import { readFontList } from './brand-fonts.ts';
import { FONTS_SKILL, placeFontListBlock, renderFontListBlock } from './font-list-doc.ts';
import { findDrift, loadVariables, renderOutputs } from './product-variables.ts';

const FACTORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');

export function generateProductFiles(options: {
  readonly factoryRoot: string;
  readonly repoRoot: string;
  readonly domain: string;
  readonly check: boolean;
}): string[] {
  const readFile = (path: string): string | null => {
    const file = join(options.repoRoot, path);
    return existsSync(file) ? readFileSync(file, 'utf8') : null;
  };
  const outputs = renderOutputs(loadVariables(options), readFile);
  const drifted = findDrift(outputs, readFile);
  if (options.check) return drifted;
  for (const path of drifted) {
    const file = join(options.repoRoot, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, outputs.get(path)!);
  }
  return drifted;
}

/**
 * The skill factory-defaults with the current values of the defaults: whether it was out of date
 * (with `check`, only whether it is). Throws when the skill has lost its generated block.
 */
export function writeDefaultsSkill(options: {
  readonly factoryRoot: string;
  readonly domain: string;
  readonly check: boolean;
}): boolean {
  const file = join(options.factoryRoot, DEFAULTS_SKILL);
  const { global, domain } = loadVariables({ ...options, repoRoot: options.factoryRoot });
  const current = readFileSync(file, 'utf8');
  const next = placeValuesBlock(current, renderValuesBlock(global, domain));
  if (next === null) throw new Error(`${DEFAULTS_SKILL} has no product-variables block`);
  if (next === current) return false;
  if (!options.check) writeFileSync(file, next);
  return true;
}

/**
 * The skill brand-design with the Factory's font list (fonts.yaml): whether it was out of date (with
 * `check`, only whether it is). Throws when the list or the skill's generated block is missing.
 */
export function writeFontListSkill(options: {
  readonly factoryRoot: string;
  readonly check: boolean;
}): boolean {
  const file = join(options.factoryRoot, FONTS_SKILL);
  const list = readFontList(options.factoryRoot);
  if (!list) throw new Error('factory/core/defaults/fonts.yaml is missing');
  const current = readFileSync(file, 'utf8');
  const next = placeFontListBlock(current, renderFontListBlock(list));
  if (next === null) throw new Error(`${FONTS_SKILL} has no font-list block`);
  if (next === current) return false;
  if (!options.check) writeFileSync(file, next);
  return true;
}

interface CommandLine {
  readonly root?: string;
  readonly domain: string;
  readonly check: boolean;
  readonly docs: boolean;
}

function reportSkill(skill: string, stale: boolean, check: boolean): void {
  if (!stale) console.log(`${skill}: up to date`);
  else console.log(`${skill}: ${check ? 'out of date' : 'updated'}`);
  if (stale && check) process.exitCode = 1;
}

function runDocs(line: CommandLine): void {
  reportSkill(
    DEFAULTS_SKILL,
    writeDefaultsSkill({ factoryRoot: FACTORY_ROOT, ...line }),
    line.check
  );
  reportSkill(FONTS_SKILL, writeFontListSkill({ factoryRoot: FACTORY_ROOT, ...line }), line.check);
}

function runProduct(line: CommandLine & { readonly root: string }): void {
  const changed = generateProductFiles({
    factoryRoot: FACTORY_ROOT,
    repoRoot: resolve(line.root),
    domain: line.domain,
    check: line.check,
  });
  if (line.check && changed.length) {
    console.error(`Drift from product.variables.yaml: ${changed.join(', ')}`);
    process.exitCode = 1;
  } else console.log(changed.length ? `Generated: ${changed.join(', ')}` : 'Up to date');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      root: { type: 'string' },
      domain: { type: 'string', default: 'booking' },
      check: { type: 'boolean', default: false },
      docs: { type: 'boolean', default: false },
    },
  });
  const { root } = values;
  if (values.docs) runDocs(values);
  else if (root) runProduct({ ...values, root });
  else throw new Error('--root <product repository> or --docs is required');
}
