// A screen design's mockups are a clickable prototype (run-8): links lead to mockups, states or files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GateOutcome } from '../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { checkMockupLinks } from './consistency-gates.ts';

const MOCKUP = 'frontend/public/mockups/login.html';

function writeMockup(html: string): string {
  const root = mkdtempSync(join(tmpdir(), 'mockup-links-'));
  mkdirSync(join(root, 'frontend', 'public', 'mockups'), { recursive: true });
  writeFileSync(join(root, MOCKUP), html);
  return root;
}

const result = {
  changedFiles: [{ path: MOCKUP, change: 'added' }],
  screenDesign: {
    file: 'docs/design/screens/login.md',
    screens: ['login'],
    mockups: [{ name: 'login', path: '/mockups/login.html' }],
  },
} as unknown as AgentResult;

test('mockup-links: links to mockups, states, files and other sites pass', () => {
  const root = writeMockup(`
    <link rel="stylesheet" href="/styles.css">
    <a href="/mockups/home.html"><img src="/brand/logo.svg" alt=""></a>
    <a href="/mockups/register.html">Зареєструватися</a>
    <a href="#forgot">Забули пароль?</a> <a href="#">Скоро</a>
    <a href="https://www.google.com/maps?q=1,2">На мапі</a>
    <form action="/mockups/home.html"></form>`);
  try {
    assert.equal(checkMockupLinks(result, root).outcome, GateOutcome.Pass);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('mockup-links: a route of the app is not a link of the prototype (run-8: the logo led to /)', () => {
  const root = writeMockup(`
    <a href="/">AI Software Factory</a>
    <a href="/hotels">Готелі</a> <a href="/hotels">Готелі</a>
    <form action="/login?return=/hotels"></form>`);
  try {
    const verdict = checkMockupLinks(result, root);
    assert.equal(verdict.outcome, GateOutcome.Fail);
    const text = verdict.findings?.map(finding => finding['message']).join('\n') ?? '';
    assert.match(text, /login\.html: "\/" is a route of the app/);
    assert.match(text, /"\/hotels" is a route of the app/);
    assert.match(text, /"\/login\?return=\/hotels" is a route of the app/);
    assert.equal(verdict.findings?.length, 3, 'a route repeated on the page is named once');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('mockup-links: a result without a screen design passes untouched', () => {
  const verdict = checkMockupLinks({ changedFiles: [] } as unknown as AgentResult, null);
  assert.equal(verdict.outcome, GateOutcome.Pass);
});
