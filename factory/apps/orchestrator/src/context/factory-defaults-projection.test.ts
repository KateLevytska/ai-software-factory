import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FACTORY_ROOT } from '../factory.ts';
import { ContextLayer, readSource } from './context-source.ts';
import {
  FACTORY_DEFAULTS_SKILL,
  projectDefaultsForQuestions,
  projectFactoryDefaults,
} from './context-projection.ts';
import { findDecidingEntry, readDefaultsCatalog } from '../quality/consistency/question-gates.ts';

const source = readSource(
  ContextLayer.Core,
  FACTORY_DEFAULTS_SKILL,
  join(FACTORY_ROOT, 'factory', 'core', 'skills', FACTORY_DEFAULTS_SKILL, 'SKILL.md')
);

test('an executor reads the defaults of its layer with their values, without the gate keywords', () => {
  const frontend = projectFactoryDefaults(source, 'frontend').content ?? '';
  const backend = projectFactoryDefaults(source, 'backend').content ?? '';
  assert.match(frontend, /### DEF-FLD-03 · Password toggle/);
  assert.doesNotMatch(backend, /DEF-FLD-03/, 'the toggle is the frontend’s');
  assert.match(backend, /### DEF-SEC-06 · Password storage/);
  assert.doesNotMatch(frontend, /DEF-SEC-06/);
  assert.doesNotMatch(frontend, /Keywords:|Layers:|DEF-ASK-01/);
  assert.doesNotMatch(frontend, /^---/, 'no frontmatter');
  const whole = readFileSync(source.file ?? '', 'utf8').length;
  assert.ok(frontend.length < whole / 2, 'less than half of the whole catalogue');
});

test('the analyst reads the question words of every default first, as one list (run-9 F-02)', () => {
  const asking = projectDefaultsForQuestions(source).content ?? '';
  const index = asking.indexOf('## Before you ask the owner');
  assert.ok(index > 0 && index < asking.indexOf('### DEF-'), 'the list comes before the entries');
  assert.match(asking, /- DEF-ACC-07 Verification code — verification code; confirmation code/);
  assert.match(asking, /- DEF-UI-06 Hotel page — hotel page layout;/);
  assert.match(asking, /### DEF-UI-06 · Hotel page/, 'the entries keep their values');
  assert.doesNotMatch(asking, /^- Keywords:/m, 'the words are not repeated under the entries');
  const catalog = readDefaultsCatalog(FACTORY_ROOT);
  const listed = catalog.filter(
    entry => entry.keywords.length && asking.includes(`- ${entry.id} ${entry.title} — `)
  );
  assert.equal(
    listed.length,
    catalog.filter(entry => entry.keywords.length).length,
    'every entry the gate knows'
  );
  assert.equal(findDecidingEntry('Which verification code length?', catalog)?.id, 'DEF-ACC-07');
});
