#!/usr/bin/env node
// Replaces string literals that stand for a member of a contracts enum (run-3, case 66) with the
// member: `task.state === 'DONE'` → `task.state === TaskState.Done`, `role: 'qa-agent'` →
// `role: AgentRole.QaAgent`, `{ DONE: 1 }` typed Record<TaskState, …> → `{ [TaskState.Done]: 1 }`.
// The enum is found from the type the literal must have (its contextual type), the other side
// of a comparison, or the switch it is a case of. Imports are added.
//
// Usage: node tools/enum-literals.mjs <tsconfig.json> <contracts file> <import specifier|relative> [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, relative, resolve } from 'node:path';

const require = createRequire(new URL('../apps/console/package.json', import.meta.url));
const ts = require('typescript');

const [configArg, contractsArg, specifierArg] = process.argv
  .slice(2)
  .filter(arg => !arg.startsWith('--'));
const write = process.argv.includes('--write');
const contractsFile = resolve(contractsArg);
const configPath = resolve(configArg);
const config = ts.getParsedCommandLineOfConfigFile(
  configPath,
  {},
  { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} }
);
const program = ts.createProgram(config.fileNames, config.options);
const checker = program.getTypeChecker();

// enum name → { value → member }
const enums = new Map();
const contracts = program.getSourceFile(contractsFile);
ts.forEachChild(contracts, node => {
  if (!ts.isEnumDeclaration(node)) return;
  const members = new Map();
  for (const member of node.members) members.set(member.initializer.text, member.name.getText());
  enums.set(node.name.text, members);
});

/** The contracts enum a type is (or is a union with); null when none. */
function enumOf(type) {
  if (!type) return null;
  const parts = type.isUnion() ? type.types : [type];
  for (const part of parts) {
    const symbol = part.getSymbol();
    const decl = symbol?.valueDeclaration ?? symbol?.declarations?.[0];
    if (!decl) continue;
    const enumDecl = ts.isEnumMember(decl) ? decl.parent : ts.isEnumDeclaration(decl) ? decl : null;
    if (enumDecl && enumDecl.getSourceFile().fileName === contractsFile) return enumDecl.name.text;
  }
  return null;
}

function arrayElementEnum(type) {
  if (!type) return null;
  const element =
    checker.getIndexTypeOfType?.(type, ts.IndexKind.Number) ?? type.getNumberIndexType?.();
  return enumOf(element);
}

const COMPARISONS = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
]);

/** The enum a string literal stands for, or null. */
function targetEnum(node) {
  const parent = node.parent;
  if (isConstAssertion(parent)) return null;
  if (
    ts.isLiteralTypeNode(parent) ||
    ts.isImportDeclaration(parent) ||
    ts.isExportDeclaration(parent)
  )
    return null;
  if (ts.isPropertyAssignment(parent) && parent.name === node) return null;
  if (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) return null;
  if (ts.isBinaryExpression(parent) && COMPARISONS.has(parent.operatorToken.kind)) {
    const other = parent.left === node ? parent.right : parent.left;
    return enumOf(checker.getTypeAtLocation(other));
  }
  if (ts.isCaseClause(parent))
    return enumOf(checker.getTypeAtLocation(parent.parent.parent.expression));
  return enumOf(checker.getContextualType(node));
}

const isConstAssertion = node =>
  ts.isAsExpression(node) &&
  ts.isTypeReferenceNode(node.type) &&
  node.type.typeName.getText() === 'const';

/** Keys of an object literal typed Record<Enum, …> (all keys values of one enum). */
function keyEnum(objectLiteral) {
  const keys = objectLiteral.properties
    .filter(
      property => ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)
    )
    .map(property => property.name);
  if (!keys.length || keys.some(key => !ts.isIdentifier(key) && !ts.isStringLiteral(key)))
    return null;
  const type = checker.getContextualType(objectLiteral);
  if (!type) return null;
  const names = type.getProperties().map(symbol => symbol.getName());
  for (const [name, members] of enums) {
    const values = new Set(members.keys());
    if (
      names.length &&
      names.every(key => values.has(key)) &&
      keys.every(key => values.has(key.text))
    )
      return name;
  }
  return null;
}

let total = 0;
for (const source of program.getSourceFiles()) {
  if (source.isDeclarationFile || source.fileName.includes('node_modules')) continue;
  if (!config.fileNames.includes(source.fileName)) continue;
  const edits = [];
  const needed = new Set();
  const visit = node => {
    if (ts.isStringLiteral(node)) {
      // `'done' as const`: the assertion goes too, the enum comes from where the expression stands.
      const asConst = isConstAssertion(node.parent) ? node.parent : null;
      const name = asConst ? enumOf(checker.getContextualType(asConst)) : targetEnum(node);
      const member = name ? enums.get(name).get(node.text) : null;
      const span = asConst ?? node;
      if (member) {
        edits.push({ start: span.getStart(), end: span.getEnd(), text: `${name}.${member}` });
        needed.add(name);
      }
    }
    if (ts.isObjectLiteralExpression(node)) {
      const name = keyEnum(node);
      for (const property of name ? node.properties : []) {
        if (!ts.isPropertyAssignment(property)) continue;
        const member = enums.get(name).get(property.name.text);
        edits.push({
          start: property.name.getStart(),
          end: property.name.getEnd(),
          text: `[${name}.${member}]`,
        });
        needed.add(name);
      }
    }
    ts.forEachChild(node, child => {
      visit(child);
    });
  };
  visit(source);
  if (!edits.length) continue;
  let text = source.text;
  for (const edit of edits.sort((left, right) => right.start - left.start))
    text = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
  if (source.fileName !== contractsFile) text = withImports(text, source, [...needed]);
  total += edits.length;
  console.log(`${relative(process.cwd(), source.fileName)}: ${edits.length}`);
  if (write) writeFileSync(source.fileName, text);
}
console.log(`${total} literal(s)${write ? '' : ' (dry run)'}`);

/** Where the file's leading imports end: only comments and blank lines may stand between them
 *  (an `import` line inside a template string further down is not one). */
function findImportsEnd(text) {
  const BETWEEN = /^(\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*$/;
  let end = 0;
  for (const match of text.matchAll(/^import[\s\S]*?from '[^']+';$/gm)) {
    if (!BETWEEN.test(text.slice(end, match.index))) break;
    end = match.index + match[0].length;
  }
  return end;
}

/** Adds value imports of the enums, turning `type X` imports of them into value imports. */
function withImports(text, source, names) {
  const specifier =
    specifierArg === 'relative'
      ? relative(dirname(source.fileName), contractsFile).replace(/^(?!\.)/, './')
      : specifierArg;
  let out = text;
  for (const name of names) {
    // `import type { A, X } from …` / `import { type X } from …`: X becomes a value import.
    out = out.replace(new RegExp(`(import\\s*\\{[^}]*?)\\btype\\s+${name}\\b`), `$1${name}`);
    const typeOnly = new RegExp(`import type \\{([^}]*)\\b${name}\\b,?([^}]*)\\} from ('[^']+');`);
    const match = typeOnly.exec(out);
    if (match) {
      const rest = `${match[1]}${match[2]}`
        .replace(/,\s*,/g, ',')
        .replace(/^\s*,|,\s*$/g, '')
        .trim();
      out = out.replace(match[0], rest ? `import type { ${rest} } from ${match[3]};` : '');
    }
    // Already a value import from any module (a re-export of the enum counts): nothing to add.
    const anyValueImport = new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from '[^']+';`);
    if (anyValueImport.test(out)) continue;
    const valueImport = new RegExp(`import \\{([^}]*)\\} from '${escape(specifier)}';`);
    const existing = valueImport.exec(out);
    if (existing && new RegExp(`\\b${name}\\b`).test(existing[1])) continue;
    if (existing) {
      out = out.replace(
        existing[0],
        `import {${existing[1].replace(/,?\s*$/, '')}, ${name} } from '${specifier}';`
      );
      continue;
    }
    const at = findImportsEnd(out);
    out = `${out.slice(0, at)}\nimport { ${name} } from '${specifier}';${out.slice(at)}`;
  }
  return out;
}

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
