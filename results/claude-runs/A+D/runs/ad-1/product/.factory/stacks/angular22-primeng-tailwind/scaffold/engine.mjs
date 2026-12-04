// Deterministic scaffolding for the angular22-primeng-tailwind stack.
// Each tpl-* skill owns templates/template.json plus templates/files/**.
// The engine expands placeholders in paths and contents, refuses to overwrite
// existing files and rejects names the conventions forbid (FE-NAME-*).
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const STACK_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const KEBAB_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const PREFIX_RE = /^[a-z][a-z0-9]*$/;
// FE-NAME-08: class names that shadow Angular APIs.
const RESERVED_CLASS_NAMES = new Set([
  'Input',
  'Output',
  'Model',
  'Component',
  'Directive',
  'Pipe',
  'Service',
  'Router',
  'Route',
  'Form',
  'Select',
  'Signal',
  'Computed',
  'Effect',
  'Resource',
  'App',
]);

export class ScaffoldError extends Error {}

const pascal = kebab =>
  kebab
    .split('-')
    .map(p => p[0].toUpperCase() + p.slice(1))
    .join('');
const camel = kebab => kebab.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const screaming = kebab => kebab.replace(/-/g, '_').toUpperCase();

const VALUE_RE = /^[A-Z][A-Z0-9_]*$/;

/** Renders `--values A_B,C` as enum members: `  AB = 'A_B',`. */
function enumMembers(values) {
  return values.map(v => `  ${pascal(v.toLowerCase().replace(/_/g, '-'))} = '${v}',`).join('\n');
}

/** Placeholder → value map for one scaffold call. */
export function placeholders({ name, feature, prefix, values }) {
  const map = { __prefix__: prefix };
  if (name) {
    Object.assign(map, {
      __name__: name,
      __Name__: pascal(name),
      __nameCamel__: camel(name),
      __NAME__: screaming(name),
    });
  }
  if (values?.length) map.__enumMembers__ = enumMembers(values);
  if (feature) {
    Object.assign(map, {
      __feature__: feature,
      __Feature__: pascal(feature),
      __featureCamel__: camel(feature),
      __FEATURE__: screaming(feature),
    });
  }
  return map;
}

/** Replaces every known placeholder; throws if an unknown `__x__` token remains. */
export function expand(text, map, where) {
  const out = text.replace(/__[A-Za-z]+__/g, token => {
    if (!(token in map)) throw new ScaffoldError(`${where}: unknown placeholder ${token}`);
    return map[token];
  });
  return out;
}

export function loadTemplate(templateName, stackRoot = STACK_ROOT) {
  const dir = join(stackRoot, 'skills', templateName, 'templates');
  const manifestPath = join(dir, 'template.json');
  if (!existsSync(manifestPath)) throw new ScaffoldError(`unknown template "${templateName}"`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  return { dir, manifest };
}

function listFiles(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) listFiles(full, base, out);
    else out.push(relative(base, full));
  }
  return out;
}

/** A variant is a target dir string, or { dir, files } when variants ship different files. */
function variantSpec(manifest, variant) {
  const spec = manifest.variants[variant];
  return typeof spec === 'string' ? { dir: spec, files: 'files' } : { files: 'files', ...spec };
}

function validate(manifest, opts) {
  const { name, feature, prefix, variant, values } = opts;
  const variants = Object.keys(manifest.variants);
  const chosen = variant ?? manifest.defaultVariant ?? variants[0];
  if (!manifest.variants[chosen])
    throw new ScaffoldError(`--variant must be one of ${variants.join(', ')}, got "${chosen}"`);
  const spec = variantSpec(manifest, chosen);

  const nameRequired = spec.nameRequired ?? manifest.nameRequired !== false;
  if (nameRequired && (!name || !KEBAB_RE.test(name)))
    throw new ScaffoldError(`--name must be kebab-case, got "${name ?? ''}"`);
  if (!nameRequired && name) throw new ScaffoldError(`variant "${chosen}" takes no --name`);
  if (!prefix || !PREFIX_RE.test(prefix))
    throw new ScaffoldError(`--prefix must be lowercase letters/digits, got "${prefix ?? ''}"`);
  for (const suffix of manifest.forbiddenNameSuffixes ?? [])
    if (name?.endsWith(suffix))
      throw new ScaffoldError(
        `--name must not end with "${suffix}"; the template adds it (got "${name}")`
      );
  if (manifest.checkReservedClassName && name && RESERVED_CLASS_NAMES.has(pascal(name)))
    throw new ScaffoldError(`"${pascal(name)}" shadows an Angular API name (FE-NAME-08)`);

  const needsFeature = spec.dir.includes('__feature__');
  if (needsFeature && !feature)
    throw new ScaffoldError(`--feature is required for variant "${chosen}"`);
  if (!needsFeature && feature) throw new ScaffoldError(`variant "${chosen}" takes no --feature`);
  if (feature && !KEBAB_RE.test(feature))
    throw new ScaffoldError(`--feature must be kebab-case, got "${feature}"`);

  const needsValues = spec.needsValues ?? manifest.needsValues ?? false;
  if (needsValues && (values?.length ?? 0) < (spec.minValues ?? manifest.minValues ?? 1))
    throw new ScaffoldError(
      `--values is required for variant "${chosen}" (e.g. --values ACTIVE,ARCHIVED)`
    );
  for (const value of values ?? [])
    if (!VALUE_RE.test(value))
      throw new ScaffoldError(`--values entries must be SCREAMING_CASE, got "${value}"`);

  for (const required of [...(manifest.requires ?? []), ...(spec.requires ?? [])])
    if (!existsSync(join(opts.appDir, required)))
      throw new ScaffoldError(
        `missing prerequisite ${required} (relative to the app dir); see the skill's "Requires"`
      );
  return { variant: chosen, spec };
}

/**
 * Expands a template into `appDir` (the product's src/app).
 * Returns { template, variant, created, next } with paths relative to appDir.
 */
export function scaffold(templateName, opts, stackRoot = STACK_ROOT) {
  const { dir, manifest } = loadTemplate(templateName, stackRoot);
  const { variant, spec } = validate(manifest, opts);
  const map = placeholders(opts);
  const baseDir = expand(spec.dir, map, `${templateName}/template.json`);
  const filesDir = join(dir, spec.files);

  const plan = listFiles(filesDir).map(rel => {
    const target = join(baseDir, expand(rel.replace(/\.tpl$/, ''), map, rel));
    const content = expand(readFileSync(join(filesDir, rel), 'utf8'), map, rel);
    return { target, content };
  });

  // A file several templates share (`keepExisting`, e.g. core/config/brand.config.ts) is written by
  // the first of them and kept as it is by the others; any other existing file stops the scaffold.
  const kept = new Set(manifest.keepExisting ?? []);
  const present = plan.filter(p => existsSync(join(opts.appDir, p.target)));
  const existing = present.filter(p => !kept.has(p.target)).map(p => p.target);
  if (existing.length) throw new ScaffoldError(`refusing to overwrite: ${existing.join(', ')}`);
  const written = plan.filter(p => !present.includes(p));

  if (!opts.dryRun)
    for (const { target, content } of written) {
      const full = join(opts.appDir, target);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }

  return {
    template: templateName,
    variant,
    created: written.map(p => p.target),
    kept: present.map(p => p.target),
    next: (manifest.next ?? []).map(line => expand(line, map, `${templateName}/template.json`)),
  };
}
