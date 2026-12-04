// API docs of the product under construction (run-3, case 28): the approved contract
// (contracts/openapi.yaml in main) as JSON for the console's API tab, and "try it"
// requests sent by the Factory to the running backend (Product preview), so the
// console needs no CORS from the product and a request can only reach that backend.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ApiTryRequest, ApiTryResponse } from '../../../../packages/contracts/src/index.ts';

export interface ContractDocument {
  readonly available: boolean;
  /** The OpenAPI document; null when it is not there yet. */
  readonly contract: Record<string, unknown> | null;
  /** Repository-relative file it was read from. */
  readonly file: string;
  /** Why there is no contract (not approved yet, a YAML error). */
  readonly reason: string | null;
}

export type TryRequest = ApiTryRequest;
export type TryResponse = ApiTryResponse;

const CONTRACT = 'contracts/openapi.yaml';
const METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
/** Only what a person types in the form; nothing that changes where the request goes. */
const HEADERS = /^(authorization|content-type|accept|x-[a-z0-9-]+)$/i;
const MAX_BODY = 524_288; // 512 KiB
const CONTRACT_OUTPUT_BYTES = 33_554_432; // 32 MiB

/**
 * YAML is parsed by the product's own `yaml` package (a dependency of the backend
 * stack), like the contract check does: the Factory itself has no YAML parser for
 * full OpenAPI documents.
 */
export class ApiDocs {
  private cache: { mtimeMs: number; doc: ContractDocument } | null = null;
  private readonly repoRoot: string;
  private readonly backendRoot: string;

  constructor(repoRoot: string, backendRoot = join(repoRoot, 'backend')) {
    this.repoRoot = repoRoot;
    this.backendRoot = backendRoot;
  }

  readContract(): ContractDocument {
    const file = join(this.repoRoot, CONTRACT);
    if (!existsSync(file))
      return {
        available: false,
        contract: null,
        file: CONTRACT,
        reason: 'There is no API contract yet: it comes with the approved architecture (A-01).',
      };
    const mtimeMs = statSync(file).mtimeMs;
    if (this.cache?.mtimeMs === mtimeMs) return this.cache.doc;
    const doc = this.parse(file);
    this.cache = { mtimeMs, doc };
    return doc;
  }

  private parse(file: string): ContractDocument {
    if (!existsSync(join(this.backendRoot, 'node_modules', 'yaml')))
      return {
        available: false,
        contract: null,
        file: CONTRACT,
        reason:
          'The backend dependencies are not installed yet (its yaml package reads the contract).',
      };
    const script =
      "const { parse } = await import('yaml'); const { readFileSync } = await import('node:fs'); process.stdout.write(JSON.stringify(parse(readFileSync(process.argv[1], 'utf8'))));";
    const out = spawnSync(process.execPath, ['--input-type=module', '-e', script, file], {
      cwd: this.backendRoot,
      encoding: 'utf8',
      maxBuffer: CONTRACT_OUTPUT_BYTES,
      timeout: 30_000,
    });
    if (out.status !== 0)
      return {
        available: false,
        contract: null,
        file: CONTRACT,
        reason: `The contract could not be read: ${(out.stderr || out.error?.message || '').trim().split('\n')[0] ?? ''}`,
      };
    try {
      const contract = JSON.parse(out.stdout) as Record<string, unknown>;
      return { available: true, contract, file: CONTRACT, reason: null };
    } catch (error) {
      return {
        available: false,
        contract: null,
        file: CONTRACT,
        reason: `The contract could not be read: ${String(error)}`,
      };
    }
  }
}

const CONTENT_TYPE = 'content-type';
const JSON_TYPE = 'application/json';
const REQUEST_TIMEOUT_MS = 30_000;
const BODYLESS_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD']);
const CUT_NOTE = '\n… (cut)';

/** The URL of a request on the running backend; throws for anything else (another host, another scheme). */
function resolveTarget(baseUrl: string, request: TryRequest): { method: string; url: URL } {
  const method = String(request.method ?? '').toUpperCase();
  if (!METHODS.has(method)) throw new Error(`method must be one of ${[...METHODS].join(', ')}`);
  const path = String(request.path ?? '');
  if (!path.startsWith('/') || path.startsWith('//'))
    throw new Error('path must start with a single /');
  const base = new URL(baseUrl);
  const url = new URL(path, base);
  if (url.origin !== base.origin) throw new Error('the request must go to the running backend');
  if (request.body && request.body.length > MAX_BODY) throw new Error('the body is too large');
  return { method, url };
}

/** The allowed headers of a request; a body without a content type is JSON. */
function buildHeaders(request: TryRequest): Record<string, string> {
  const allowed = Object.entries(request.headers ?? {}).filter(
    (entry): entry is [string, string] => HEADERS.test(entry[0]) && typeof entry[1] === 'string'
  );
  const headers = Object.fromEntries(allowed);
  const typed = Object.keys(headers).some(key => key.toLowerCase() === CONTENT_TYPE);
  return request.body && !typed ? { ...headers, [CONTENT_TYPE]: JSON_TYPE } : headers;
}

/** Sends one request to the running backend; the target is always `baseUrl` (no other host, no other scheme). */
export async function tryRequest(
  baseUrl: string,
  request: TryRequest,
  fetcher: typeof fetch = fetch
): Promise<TryResponse> {
  const { method, url } = resolveTarget(baseUrl, request);
  const started = Date.now();
  const sendsBody = Boolean(request.body) && !BODYLESS_METHODS.has(method);
  const response = await fetcher(url, {
    method,
    headers: buildHeaders(request),
    ...(sendsBody ? { body: request.body } : {}),
    redirect: 'manual',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = await response.text();
  return {
    status: response.status,
    statusText: response.statusText,
    contentType: response.headers.get(CONTENT_TYPE),
    body: body.length > MAX_BODY ? `${body.slice(0, MAX_BODY)}${CUT_NOTE}` : body,
    durationMs: Date.now() - started,
    url: url.toString(),
  };
}
