#!/usr/bin/env node
// API models from the approved contract (stack.yaml → commands.generateApiTypes), run by the
// Factory in main after every contract change (run-3, case 54). Replaces openapi-typescript,
// whose 2000-line output was mostly `put?: never` noise and wrote closed sets as string unions:
// here every schema of components.schemas becomes one interface, and every enum a string enum
// (FE-CQ-01), with the contract's descriptions. Paths and operations are not types: the
// endpoint enums of the features carry them (FE-DATA-02).
//
// Usage: node api-models.mjs <contract.yaml> -o <output.ts>
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/** The `yaml` package of the product (backend), the stack skeleton, another product or the network, in that order. */
export function parseYamlFile(file) {
  const text = readFileSync(file, 'utf8');
  const repo = dirname(dirname(resolve(file)));
  const factory = join(HERE, '..', '..', '..', '..');
  const products = existsSync(join(factory, 'workspace'))
    ? readdirSync(join(factory, 'workspace')).map(name =>
        join(factory, 'workspace', name, 'backend')
      )
    : [];
  for (const base of [
    process.cwd(),
    join(repo, 'backend'),
    join(factory, 'sandbox-backend'),
    factory,
    ...products,
  ]) {
    try {
      const { parse } = createRequire(join(base, 'package.json'))('yaml');
      return parse(text);
    } catch {
      // not installed there
    }
  }
  const out = spawnSync('npx', ['-y', 'yaml@2.8.1', '--json', '--single'], {
    input: text,
    encoding: 'utf8',
  });
  if (out.status !== 0) throw new Error(`cannot parse ${file}: ${out.stderr}`);
  return JSON.parse(out.stdout);
}

const pascal = value =>
  String(value)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1))
    .join('') || 'Value';
/** Words a symbol of an enum value stands for, so `3+` and `3` stay apart. */
const SYMBOL_WORDS = { '+': ' plus ', '<': ' less ', '>': ' more ' };
/** A value that starts with a digit gets this prefix: an enum member cannot have a numeric name (run-10: `1 = '1'`). */
const NUMERIC_PREFIX = 'N';
/** The enum member of a value: `sea-view` → SeaView, `3+` → N3Plus, `1` → N1. */
export const enumMember = value => {
  const spelled = String(value).replace(/[+<>]/g, symbol => SYMBOL_WORDS[symbol]);
  const name = pascal(spelled);
  return /^\d/.test(name) ? `${NUMERIC_PREFIX}${name}` : name;
};
const key = name => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : `'${name}'`);
const doc = (text, indent = '') =>
  text
    ? `${indent}/** ${String(text)
        .trim()
        .replace(/\*\//g, '*\\/')
        .replace(/\s*\n\s*/g, ' ')} */\n`
    : '';

/** TypeScript source of the models of an OpenAPI document. */
export function generateModels(contract, source = 'contracts/openapi.yaml') {
  const schemas = contract?.components?.schemas ?? {};
  const enums = new Map(); // name → { values, description }
  const blocks = [];

  const refName = ref => ref.split('/').pop();
  const enumOf = (name, schema) => {
    enums.set(name, { values: schema.enum, description: schema.description });
    return name;
  };

  /** A type expression for a schema; inline enums get a name from their owner and property. */
  const typeOf = (schema, owner, indent) => {
    if (!schema || typeof schema !== 'object') return 'unknown';
    if (schema.$ref) return refName(schema.$ref);
    if (Array.isArray(schema.enum) && schema.enum.every(v => typeof v === 'string'))
      return enumOf(owner, schema);
    for (const k of ['oneOf', 'anyOf'])
      if (Array.isArray(schema[k]))
        return schema[k].map((s, i) => typeOf(s, `${owner}${i + 1}`, indent)).join(' | ');
    if (Array.isArray(schema.allOf))
      return schema.allOf.map((s, i) => typeOf(s, `${owner}${i + 1}`, indent)).join(' & ');
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const nullable = types.includes('null') || schema.nullable === true;
    const base = types.filter(t => t && t !== 'null');
    const one = t => {
      switch (t) {
        case 'string':
          return 'string';
        case 'integer':
        case 'number':
          return 'number';
        case 'boolean':
          return 'boolean';
        case 'array':
          return `${wrap(typeOf(schema.items, `${owner}Item`, indent))}[]`;
        default:
          return objectOf(schema, owner, indent);
      }
    };
    const expr = (base.length ? base : ['object']).map(one).join(' | ');
    return nullable ? `${expr} | null` : expr;
  };
  const wrap = t => (/[|&]/.test(t) ? `(${t})` : t);
  const objectOf = (schema, owner, indent) => {
    const props = schema.properties ?? {};
    if (!Object.keys(props).length)
      return schema.additionalProperties && typeof schema.additionalProperties === 'object'
        ? `Record<string, ${typeOf(schema.additionalProperties, `${owner}Value`, indent)}>`
        : 'Record<string, unknown>';
    const required = new Set(schema.required ?? []);
    const inner = `${indent}  `;
    const lines = Object.entries(props).map(([name, prop]) => {
      const note = [prop.description, prop.format ? `Format: ${prop.format}` : null]
        .filter(Boolean)
        .join(' · ');
      return `${doc(note, inner)}${inner}readonly ${key(name)}${required.has(name) ? '' : '?'}: ${typeOf(prop, `${owner}${pascal(name)}`, inner)};`;
    });
    return `{\n${lines.join('\n')}\n${indent}}`;
  };

  for (const [name, schema] of Object.entries(schemas)) {
    if (Array.isArray(schema.enum)) {
      enumOf(name, schema);
      continue;
    }
    const isObject =
      (schema.type === 'object' || schema.properties) &&
      !schema.allOf &&
      !schema.oneOf &&
      !schema.anyOf;
    if (isObject)
      blocks.push(
        `${doc(schema.description)}export interface ${name} ${objectOf(schema, name, '')}`
      );
    else if (
      Array.isArray(schema.allOf) &&
      schema.allOf.length === 2 &&
      schema.allOf[0].$ref &&
      !schema.allOf[1].$ref
    )
      blocks.push(
        `${doc(schema.description)}export interface ${name} extends ${refName(schema.allOf[0].$ref)} ${objectOf(schema.allOf[1], name, '')}`
      );
    else
      blocks.push(`${doc(schema.description)}export type ${name} = ${typeOf(schema, name, '')};`);
  }

  const enumBlocks = [...enums].map(
    ([name, { values, description }]) =>
      `${doc(description)}export enum ${name} {\n${values.map(v => `  ${enumMember(v)} = '${String(v).replace(/'/g, "\\'")}',`).join('\n')}\n}`
  );
  const header = `/**\n * API models of ${source} — generated by the Factory (stack command generateApiTypes) after every\n * contract change. Never edit by hand (FE-STRUCT-07): change the contract instead.\n */\n`;
  return `${header}\n${[...enumBlocks, ...blocks].join('\n\n')}\n`;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const outAt = args.indexOf('-o');
  const input = args.find((a, i) => i !== outAt && i !== outAt + 1);
  const output = outAt >= 0 ? args[outAt + 1] : null;
  if (!input || !output || !existsSync(input)) {
    console.error('usage: node api-models.mjs <contract.yaml> -o <output.ts>');
    process.exit(2);
  }
  const source = relative(dirname(dirname(resolve(input))), resolve(input));
  mkdirSync(dirname(resolve(output)), { recursive: true });
  writeFileSync(output, generateModels(parseYamlFile(input), source));
  console.log(`wrote ${output}`);
}
