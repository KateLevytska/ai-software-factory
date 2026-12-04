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
import {
  issueToken,
  readPrincipal,
  requirePrincipal,
  requireRole,
  Role,
  verifyToken,
} from '../../src/core/security.ts';

const SECRET = 'test-secret';
const CUSTOMER = { id: 'user-1', role: Role.Customer };

/** A request as Fastify hands it to a preHandler: headers, the app's config and the principal. */
function buildRequest(authorization?: string): FastifyRequest {
  return {
    headers: authorization ? { authorization } : {},
    server: { deps: { config: { tokenSecret: SECRET } } },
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

  it('signs a principal and refuses a forged token', () => {
    const token = issueToken(SECRET, CUSTOMER);
    expect(verifyToken(SECRET, token)).toEqual(CUSTOMER);
    expect(verifyToken('another-secret', token)).toBeNull();
  });

  it('sets the principal from the bearer token and checks the role @BKG-AUTH-001', async () => {
    const request = buildRequest(`Bearer ${issueToken(SECRET, CUSTOMER)}`);
    await requirePrincipal(request, {} as never);
    expect(readPrincipal(request)).toEqual(CUSTOMER);
    await expect(requireRole(Role.Customer)(request)).resolves.toBeUndefined();
    await expect(requireRole(Role.Admin)(request)).rejects.toThrow('Not allowed for your role.');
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
