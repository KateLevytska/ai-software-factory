// API docs tab (run-3, case 28): the contract as JSON and requests that only reach the running backend.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FACTORY_ROOT } from '../factory.ts';
import { ApiDocs, tryRequest } from './api-docs.ts';

const PRODUCT_BACKEND = join(FACTORY_ROOT, 'workspace', 'hotel-booking-app', 'backend');

test(
  "api docs: no contract yet says why; a contract is read with the backend's yaml package",
  { skip: !existsSync(join(PRODUCT_BACKEND, 'node_modules', 'yaml')) },
  () => {
    const repo = mkdtempSync(join(tmpdir(), 'asf-docs-'));
    try {
      const docs = new ApiDocs(repo, PRODUCT_BACKEND);
      const missing = docs.readContract();
      assert.equal(missing.available, false);
      assert.match(missing.reason ?? '', /no API contract yet/);
      mkdirSync(join(repo, 'contracts'));
      writeFileSync(
        join(repo, 'contracts/openapi.yaml'),
        "openapi: 3.1.0\ninfo: { title: Hotel, version: '1' }\npaths:\n  /health:\n    get:\n      summary: Health\n      responses: { '200': { description: OK } }\n"
      );
      const doc = new ApiDocs(repo, PRODUCT_BACKEND).readContract();
      assert.equal(doc.available, true);
      assert.deepEqual(Object.keys((doc.contract?.['paths'] ?? {}) as object), ['/health']);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  }
);

test('try it: the request goes only to the running backend, with the allowed headers', async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const fetcher = (async (url: URL, init: RequestInit) => {
    seen.push({ url: url.toString(), init });
    return new Response('{"ok":true}', {
      status: 201,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
  const answer = await tryRequest(
    'http://localhost:3000',
    {
      method: 'post',
      path: '/bookings?x=1',
      body: '{"a":1}',
      headers: { Authorization: 'Bearer t', Host: 'evil', Cookie: 'c' },
    },
    fetcher
  );
  assert.deepEqual(
    [answer.status, answer.body, answer.url],
    [201, '{"ok":true}', 'http://localhost:3000/bookings?x=1']
  );
  const headers = seen[0]!.init.headers as Record<string, string>;
  assert.deepEqual(Object.keys(headers).sort(), ['Authorization', 'content-type']);
  await assert.rejects(
    tryRequest('http://localhost:3000', { method: 'GET', path: '//evil.example/x' }, fetcher),
    /single \//
  );
  await assert.rejects(
    tryRequest('http://localhost:3000', { method: 'GET', path: 'http://evil.example/' }, fetcher),
    /start with/
  );
  await assert.rejects(
    tryRequest('http://localhost:3000', { method: 'TRACE', path: '/' }, fetcher),
    /method must be/
  );
});
