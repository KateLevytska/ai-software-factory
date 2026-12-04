// The skeleton's building blocks, tested on their own: features use them from their first task,
// and a task that replaces one replaces its test too (BE-CQ-14: nothing exported goes unused).
import { describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import type { FastifyRequest } from 'fastify';
import { getTodayIn } from '../../src/core/clock.ts';
import {
  DomainError,
  FieldProblem,
  installErrorHandler,
  Problem,
  RuleViolation,
} from '../../src/core/errors.ts';
import { HttpStatus } from '../../src/core/http-status.ts';
import { createFixedClock } from '../../src/core/clock.ts';
import { issueToken, requirePrincipal, verifyToken } from '../../src/core/security.ts';

const SECRET = 'test-secret';
const CLAIMS = { sessionId: 'session-1', expiresAt: 1_800_000_000 };

/** A request as Fastify hands it to a preHandler: headers and the app's dependencies. */
function buildRequest(authorization?: string): FastifyRequest {
  return {
    headers: authorization ? { authorization } : {},
    server: { deps: { config: { tokenSecret: SECRET }, clock: createFixedClock('2027-03-01') } },
    principal: null,
  } as unknown as FastifyRequest;
}

describe('core building blocks', () => {
  it('gives the calendar date in the hotel time zone @BKG-INV-004', () => {
    expect(getTodayIn('Europe/Kyiv', new Date('2027-03-01T22:30:00Z'))).toBe('2027-03-02');
  });

  it('a rule violation is a domain error with 422 and its rule', () => {
    const error = new RuleViolation('Choose at least one night.', 'BKG-INV-003');
    expect(error).toBeInstanceOf(DomainError);
    expect(error.status).toBe(HttpStatus.UnprocessableEntity);
    expect(error.rule).toBe('BKG-INV-003');
  });

  it('describes one error body with its field problems', () => {
    expect(Problem.required).toEqual(['title', 'status']);
    expect(FieldProblem.required).toEqual(['field', 'message']);
  });

  it('signs the claims of a session and refuses a forged token', () => {
    const token = issueToken(SECRET, CLAIMS);
    expect(verifyToken(SECRET, token)).toEqual(CLAIMS);
    expect(verifyToken('another-secret', token)).toBeNull();
    expect(verifyToken(SECRET, `${token.split('.')[0] ?? ''}.AAAA`)).toBeNull();
    expect(verifyToken(SECRET, 'no-dot')).toBeNull();
  });

  it('answers 401 without a token', async () => {
    await expect(requirePrincipal(buildRequest(), {} as never)).rejects.toMatchObject({
      status: HttpStatus.Unauthorized,
    });
  });

  it('answers a body that is not JSON with a 400 problem, not a 500', async () => {
    const app = Fastify();
    installErrorHandler(app);
    app.post('/echo', async request => request.body);
    const answer = await app.inject({
      method: 'POST',
      url: '/echo',
      headers: { 'content-type': 'application/json' },
      payload: '{ not json',
    });
    expect(answer.statusCode).toBe(HttpStatus.BadRequest);
    expect(answer.json()).toMatchObject({ title: 'BadRequest', status: HttpStatus.BadRequest });
  });

  it('answers a media type it does not parse with a 415 problem', async () => {
    const app = Fastify();
    installErrorHandler(app);
    app.post('/echo', async request => request.body);
    const answer = await app.inject({
      method: 'POST',
      url: '/echo',
      headers: { 'content-type': 'text/xml' },
      payload: '<a/>',
    });
    expect(answer.statusCode).toBe(HttpStatus.UnsupportedMediaType);
    expect(answer.json()).toMatchObject({ title: 'UnsupportedMediaType' });
  });
});
