// Domain errors and the one handler that turns them into RFC 9457 problem
// details (BE-ERR-01, BE-ERR-02). Services throw these; only HTTP code replies.
import { Type, type Static } from '@sinclair/typebox';
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import { HttpStatus } from './http-status.ts';

export class DomainError extends Error {
  readonly status: HttpStatus;
  /** Domain rule id the error enforces, e.g. BKG-INV-001. */
  readonly rule: string | undefined;

  constructor(message: string, status: HttpStatus, rule?: string) {
    super(message);
    this.status = status;
    this.rule = rule;
  }
}

export class NotFound extends DomainError {
  override readonly name = 'NotFound';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.NotFound, rule);
  }
}

export class Unauthorized extends DomainError {
  override readonly name = 'Unauthorized';
  constructor(message = 'Sign in first.') {
    super(message, HttpStatus.Unauthorized);
  }
}

export class Forbidden extends DomainError {
  override readonly name = 'Forbidden';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.Forbidden, rule);
  }
}

export class Conflict extends DomainError {
  override readonly name = 'Conflict';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.Conflict, rule);
  }
}

export class RuleViolation extends DomainError {
  override readonly name = 'RuleViolation';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.UnprocessableEntity, rule);
  }
}

/** A field the request got wrong (validation): the frontend shows it next to that field. */
export const FieldProblem = Type.Object({ field: Type.String(), message: Type.String() });

/** The error body of every operation (API contract, RFC 9457): one shape for every error. */
export const Problem = Type.Object({
  type: Type.Optional(Type.String()),
  title: Type.String(),
  status: Type.Integer(),
  detail: Type.Optional(Type.String()),
  rule: Type.Optional(Type.String()),
  errors: Type.Optional(Type.Array(FieldProblem)),
});
export type Problem = Static<typeof Problem>;

type ValidationIssue = NonNullable<FastifyError['validation']>[number];

/** `/checkIn` → `checkIn`; a missing property is named by its own field. */
function toFieldProblem(issue: ValidationIssue): Static<typeof FieldProblem> {
  const missing = (issue.params as { missingProperty?: unknown }).missingProperty;
  const path = issue.instancePath.replace(/^\//, '').replace(/\//g, '.');
  const field = typeof missing === 'string' ? [path, missing].filter(Boolean).join('.') : path;
  return { field, message: issue.message ?? 'is not valid' };
}

/**
 * The client errors Fastify answers itself before any handler runs — a body that is not JSON, a
 * body too large, a media type it does not parse — by the title of their status, never a 500.
 */
const FRAMEWORK_CLIENT_ERRORS: Readonly<Partial<Record<number, string>>> = {
  [HttpStatus.BadRequest]: 'BadRequest',
  [HttpStatus.PayloadTooLarge]: 'PayloadTooLarge',
  [HttpStatus.UnsupportedMediaType]: 'UnsupportedMediaType',
};

function sendProblem(reply: FastifyReply, body: Problem): FastifyReply {
  return reply.code(body.status).type('application/problem+json').send(body);
}

export function installErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof DomainError)
      return sendProblem(reply, {
        type: 'about:blank',
        title: error.name,
        status: error.status,
        detail: error.message,
        ...(error.rule ? { rule: error.rule } : {}),
      });
    if (error.validation)
      return sendProblem(reply, {
        type: 'about:blank',
        title: 'ValidationError',
        status: HttpStatus.UnprocessableEntity,
        detail: 'The request is not valid.',
        errors: error.validation.map(toFieldProblem),
      });
    const clientTitle = error.statusCode ? FRAMEWORK_CLIENT_ERRORS[error.statusCode] : undefined;
    if (clientTitle && error.statusCode)
      return sendProblem(reply, {
        type: 'about:blank',
        title: clientTitle,
        status: error.statusCode,
        detail: error.message,
      });
    request.log.error(error);
    return sendProblem(reply, {
      type: 'about:blank',
      title: 'InternalError',
      status: HttpStatus.InternalServerError,
      detail: 'Unexpected error.',
    });
  });
}
