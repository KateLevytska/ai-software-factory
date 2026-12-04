#!/usr/bin/env node
// BE-API-04: compares the OpenAPI document the app generates from its route
// schemas (@fastify/swagger) with the ApiContract.
//
// Run from the backend root (it imports the app and the product's `yaml` package):
//   node api-contract.mjs --app src/app.ts --contract ../contracts/openapi.yaml [--require-all] [--json]
//
// The app module exports `buildApp(overrides: Partial<Deps> = {})` returning a Fastify instance; it must
// not need a live database to start (the pool connects lazily).
//
// For every operation the app implements:
//   - it exists in the contract (no undocumented endpoints),
//   - path and query parameters (location, name, required) are the same,
//   - a request body is expected by both or by neither,
//   - success (2xx) codes are the same, and every error code of the contract is
//     declared in the route's response schema; 400/422 added by validation are
//     accepted when the contract omits them.
// Operations of the contract the app does not implement yet are pending; with
// --require-all they fail (final acceptance). Exit code 1 on any failure.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

export function loadContract(path, cwd = process.cwd()) {
  const text = readFileSync(path, 'utf8');
  if (path.endsWith('.json')) return JSON.parse(text);
  let yaml;
  try {
    yaml = createRequire(resolve(cwd, 'package.json'))('yaml');
  } catch {
    throw new Error('the product needs the `yaml` package (devDependency) to read a YAML contract');
  }
  return yaml.parse(text);
}

const normPath = path => (path.replace(/\/$/, '') || '/').replace(/\{[^}]+\}/g, '{}');

function deref(doc, node) {
  if (node && typeof node.$ref === 'string' && node.$ref.startsWith('#/'))
    return (
      node.$ref
        .slice(2)
        .split('/')
        .reduce((n, key) => (n && typeof n === 'object' ? n[key] : undefined), doc) ?? {}
    );
  return node;
}

function operations(doc) {
  const ops = new Map();
  for (const [path, item] of Object.entries(doc.paths ?? {}))
    for (const method of METHODS)
      if (item[method])
        ops.set(`${method.toUpperCase()} ${normPath(path)}`, {
          ...item[method],
          parameters: [...(item.parameters ?? []), ...(item[method].parameters ?? [])],
        });
  return ops;
}

function params(doc, op) {
  const out = new Set();
  for (const raw of op.parameters ?? []) {
    const p = deref(doc, raw);
    // Path parameter names may differ ({id} vs {bookingId}); their position is what matters.
    if (p.in === 'path') out.add('path {} required');
    else if (p.in === 'query') out.add(`query ${p.name} ${p.required ? 'required' : 'optional'}`);
  }
  return out;
}

const codes = op => new Set(Object.keys(op.responses ?? {}).filter(c => c !== 'default'));
const diff = (a, b) => [...a].filter(x => !b.has(x)).sort();

export function compare(contract, app, { requireAll = false } = {}) {
  const expected = operations(contract);
  const actual = operations(app);
  const failures = [];
  for (const [key, have] of [...actual].sort(([a], [b]) => a.localeCompare(b))) {
    const want = expected.get(key);
    if (!want) {
      failures.push(`${key}: not in the contract (undocumented endpoint)`);
      continue;
    }
    const pWant = params(contract, want);
    const pHave = params(app, have);
    if (diff(pWant, pHave).length || diff(pHave, pWant).length)
      failures.push(
        `${key}: parameters differ (missing ${diff(pWant, pHave).join(', ') || '-'}; unexpected ${diff(pHave, pWant).join(', ') || '-'})`
      );
    if (Boolean(want.requestBody) !== Boolean(have.requestBody))
      failures.push(
        `${key}: request body ${want.requestBody ? 'expected' : 'not expected'} by the contract`
      );
    const cWant = codes(want);
    const cHave = codes(have);
    const okWant = new Set([...cWant].filter(c => c.startsWith('2')));
    const okHave = new Set([...cHave].filter(c => c.startsWith('2')));
    if (diff(okWant, okHave).length || diff(okHave, okWant).length)
      failures.push(
        `${key}: success codes [${[...okHave].sort()}] != contract [${[...okWant].sort()}]`
      );
    const undeclared = diff(cWant, cHave).filter(c => !c.startsWith('2'));
    if (undeclared.length)
      failures.push(
        `${key}: error codes [${undeclared}] of the contract are not declared in schema.response`
      );
    const unexpected = diff(cHave, cWant).filter(
      c => !c.startsWith('2') && c !== '400' && c !== '422'
    );
    if (unexpected.length)
      failures.push(`${key}: error codes [${unexpected}] are not in the contract`);
  }
  const pending = [...expected.keys()].filter(k => !actual.has(k)).sort();
  if (requireAll) failures.push(...pending.map(k => `${k}: in the contract but not implemented`));
  return { failures, pending };
}

async function appOpenApi(appPath) {
  const mod = await import(pathToFileURL(resolve(appPath)).href);
  const build = mod.buildApp ?? mod.default;
  if (typeof build !== 'function') throw new Error(`${appPath} must export buildApp()`);
  const app = await build();
  try {
    await app.ready();
    if (typeof app.swagger !== 'function')
      throw new Error('the app does not register @fastify/swagger');
    return app.swagger();
  } finally {
    await app.close();
  }
}

// fileURLToPath decodes the URL: a path with a space (Local Sites) must still match argv[1].
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { values } = parseArgs({
    options: {
      app: { type: 'string', default: 'src/app.ts' },
      contract: { type: 'string' },
      'require-all': { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
    },
  });
  if (!values.contract) {
    process.stderr.write('--contract <path> is required\n');
    process.exit(2);
  }
  const { failures, pending } = compare(
    loadContract(values.contract),
    await appOpenApi(values.app),
    { requireAll: values['require-all'] }
  );
  if (values.json) process.stdout.write(`${JSON.stringify({ failures, pending }, null, 2)}\n`);
  else {
    for (const f of failures) process.stdout.write(`FAIL  ${f}\n`);
    for (const p of pending) process.stdout.write(`todo  ${p}\n`);
    process.stdout.write(
      `\n${failures.length} failure(s), ${pending.length} pending operation(s)\n`
    );
  }
  process.exit(failures.length ? 1 : 0);
}
