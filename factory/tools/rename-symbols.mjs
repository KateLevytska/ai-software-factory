#!/usr/bin/env node
// Renames declarations through the TypeScript language service, with every reference in the
// project (imports, re-exports, interface members, shorthand properties): the methods and
// functions named after a noun get a verb (run-3, case 68). The mapping lists each declaration
// by file, line and name.
//
// Usage: node tools/rename-symbols.mjs <tsconfig.json> <mapping.json> [--write]
//   mapping.json: [{ "file": "src/store/database.ts", "line": 116, "name": "tasks", "to": "listTasks" }, …]
//   (file relative to the tsconfig's folder)
// TypeScript is taken from apps/console (the one install of the repository).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, relative, resolve } from 'node:path';

const require = createRequire(new URL('../apps/console/package.json', import.meta.url));
const ts = require('typescript');

const [configArg, mappingArg] = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const write = process.argv.includes('--write');
const configPath = resolve(configArg);
const root = dirname(configPath);
const mapping = JSON.parse(readFileSync(mappingArg, 'utf8'));

const config = ts.getParsedCommandLineOfConfigFile(
  configPath,
  {},
  { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} }
);
const files = new Map(config.fileNames.map(file => [file, readFileSync(file, 'utf8')]));
const versions = new Map();
const host = {
  getScriptFileNames: () => [...files.keys()],
  getScriptVersion: file => String(versions.get(file) ?? 0),
  getScriptSnapshot: file => {
    const text = files.get(file) ?? (ts.sys.fileExists(file) ? ts.sys.readFile(file) : undefined);
    return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
  },
  getCurrentDirectory: () => root,
  getCompilationSettings: () => config.options,
  getDefaultLibFileName: options => ts.getDefaultLibFilePath(options),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
};
const service = ts.createLanguageService(host, ts.createDocumentRegistry());

/** The position of the declared name on its line (the first identifier with that text there). */
function findDeclaration(file, line, name) {
  const text = files.get(file);
  if (text === undefined) return null;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  let found = null;
  const visit = node => {
    if (found) return;
    if (
      ts.isIdentifier(node) &&
      node.text === name &&
      source.getLineAndCharacterOfPosition(node.getStart()).line + 1 === line
    )
      found = node.getStart();
    else ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

let renamed = 0;
const failures = [];
// Lines move as files change: each entry is located again in the current text, by name near its line.
for (const entry of mapping) {
  const file = resolve(root, entry.file);
  let position = null;
  for (let offset = 0; offset <= 40 && position === null; offset++)
    position =
      findDeclaration(file, entry.line + offset, entry.name) ??
      findDeclaration(file, entry.line - offset, entry.name);
  if (position === null) {
    failures.push(`${entry.file}:${entry.line} ${entry.name}: not found`);
    continue;
  }
  // Without prefix and suffix text: a re-export takes the new name too, never `newName as oldName`.
  const locations = service.findRenameLocations(file, position, false, false, {
    providePrefixAndSuffixTextForRename: false,
  });
  if (!locations?.length) {
    failures.push(`${entry.file}:${entry.line} ${entry.name}: cannot rename`);
    continue;
  }
  const byFile = Map.groupBy(locations, location => location.fileName);
  for (const [locationFile, fileLocations] of byFile) {
    let text = files.get(locationFile);
    if (text === undefined) continue;
    for (const location of fileLocations.sort(
      (left, right) => right.textSpan.start - left.textSpan.start
    )) {
      const { start, length } = location.textSpan;
      text =
        text.slice(0, start) +
        (location.prefixText ?? '') +
        entry.to +
        (location.suffixText ?? '') +
        text.slice(start + length);
    }
    files.set(locationFile, text);
    versions.set(locationFile, (versions.get(locationFile) ?? 0) + 1);
  }
  renamed++;
  console.log(`${entry.file}: ${entry.name} → ${entry.to} (${locations.length} place(s))`);
}
if (write)
  for (const [file, version] of versions) if (version) writeFileSync(file, files.get(file));
for (const failure of failures) console.log(`! ${failure}`);
console.log(
  `${renamed} renamed${write ? '' : ' (dry run: --write to apply)'}, ${failures.length} not`
);
