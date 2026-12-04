// The skeleton's building blocks, tested on their own: features use them from their first task,
// and a task that replaces one replaces its test too (BE-CQ-14: nothing exported goes unused).
import { describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import type { FastifyRequest } from 'fastify';
import { createFixedClock, getTodayIn, SettableClock } from '../../src/core/clock.ts';
import {
  DomainError,
  FieldProblem,
  installErrorHandler,
  Problem,
  RuleViolation,
} from '../../src/core/errors.ts';
import { HttpStatus } from '../../src/core/http-status.ts';
import {
  issueToken,
  readPrincipal,
  requirePrincipal,
  requireRole,
  Role,
  verifyToken,
} from '../../src/core/security.ts';

const SECRET = 'test-secret';
const CUSTOMER = { id: 'user-1', role: Role.Customer, sessionId: 'session-1' };
const NOW = new Date('2027-03-01T10:00:00Z');
const LATER = new Date('2027-03-01T10:15:00Z');

/** A request as Fastify hands it to a preHandler: headers, the app's config and the principal. */
function buildRequest(authorization?: string): FastifyRequest {
  return {
    headers: authorization ? { authorization } : {},
    server: { deps: { config: { tokenSecret: SECRET }, clock: { getWallNow: () => NOW } } },
    principal: null,
  } as unknown as FastifyRequest;
}

describe('core building blocks', () => {
  it('gives the calendar date in the hotel time zone @BKG-INV-004', () => {
    expect(getTodayIn('Europe/Kyiv', new Date('2027-03-01T22:30:00Z'))).toBe('2027-03-02');
  });

  it('pins the business time while the wall clock runs on @BKG-INV-004', () => {
    const clock = new SettableClock(() => NOW);
    clock.setPinned(new Date('2027-05-01T21:30:00Z'));
    expect(clock.getToday('Europe/Kyiv')).toBe('2027-05-02');
    expect(clock.getWallNow()).toBe(NOW);
    clock.setPinned(null);
    expect(clock.getNow()).toBe(NOW);
    expect(createFixedClock(NOW).getToday('UTC')).toBe('2027-03-01');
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

  it('signs a principal and refuses a forged or expired token', () => {
    const token = issueToken(SECRET, CUSTOMER, LATER);
    expect(verifyToken(SECRET, token, NOW)).toEqual(CUSTOMER);
    expect(verifyToken('another-secret', token, NOW)).toBeNull();
    expect(verifyToken(SECRET, token, LATER)).toBeNull();
    expect(verifyToken(SECRET, 'not-a-token', NOW)).toBeNull();
  });

  it('checks the role of the principal @BKG-AUTH-001', async () => {
    const request = { principal: CUSTOMER } as unknown as FastifyRequest;
    expect(readPrincipal(request)).toEqual(CUSTOMER);
    await expect(requireRole(Role.Customer)(request)).resolves.toBeUndefined();
    await expect(requireRole(Role.Admin)(request)).rejects.toThrow('Not allowed for your role.');
    await expect(requireRole(Role.Admin)(buildRequest())).rejects.toMatchObject({ status: 401 });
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
