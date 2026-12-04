import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { readPrincipal, requirePrincipal } from '../../core/security.ts';
import { Session } from '../../core/session-schema.ts';
import {
  Credentials,
  EmailCode,
  EmailRequest,
  InvitationAcceptance,
  PasswordReset,
  RefreshRequest,
  Registration,
  RegistrationResult,
} from './schemas.ts';
import {
  acceptInvitation,
  confirmRegistration,
  refreshSession,
  register,
  sendPasswordResetCode,
  resetPassword,
  sendNewRegistrationCode,
  sendNewInvitationCode,
  signIn,
  signOut,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum AuthRoute {
  Registrations = '/auth/registrations',
  RegistrationCode = '/auth/registrations/code',
  RegistrationConfirm = '/auth/registrations/confirm',
  ResetRequest = '/auth/password-resets',
  ResetConfirm = '/auth/password-resets/confirm',
  SignIn = '/auth/sign-in',
  Refresh = '/auth/refresh',
  SignOut = '/auth/sign-out',
  InvitationCode = '/auth/invitations/code',
  InvitationAccept = '/auth/invitations/accept',
}

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.post(
    AuthRoute.Registrations,
    {
      schema: {
        body: Registration,
        response: { 201: RegistrationResult, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) =>
      reply.code(HttpStatus.Created).send(await register(app.deps, request.body))
  );

  api.post(
    AuthRoute.RegistrationCode,
    { schema: { body: EmailRequest, response: { 204: Type.Null(), 422: Problem } } },
    async (request, reply) => {
      await sendNewRegistrationCode(app.deps, request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    AuthRoute.RegistrationConfirm,
    { schema: { body: EmailCode, response: { 200: Session, 422: Problem } } },
    request => confirmRegistration(app.deps, request.body)
  );

  api.post(
    AuthRoute.ResetRequest,
    { schema: { body: EmailRequest, response: { 204: Type.Null(), 422: Problem } } },
    async (request, reply) => {
      await sendPasswordResetCode(app.deps, request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    AuthRoute.ResetConfirm,
    { schema: { body: PasswordReset, response: { 204: Type.Null(), 422: Problem } } },
    async (request, reply) => {
      await resetPassword(app.deps, request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    AuthRoute.SignIn,
    {
      schema: {
        body: Credentials,
        response: { 200: Session, 401: Problem, 403: Problem, 422: Problem, 429: Problem },
      },
    },
    request => signIn(app.deps, request.ip, request.body)
  );

  api.post(
    AuthRoute.Refresh,
    { schema: { body: RefreshRequest, response: { 200: Session, 401: Problem, 422: Problem } } },
    request => refreshSession(app.deps, request.body)
  );

  api.post(
    AuthRoute.SignOut,
    {
      preHandler: requirePrincipal,
      schema: { response: { 204: Type.Null(), 401: Problem } },
    },
    async (request, reply) => {
      await signOut(app.deps, readPrincipal(request));
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    AuthRoute.InvitationCode,
    { schema: { body: EmailRequest, response: { 204: Type.Null(), 422: Problem } } },
    async (request, reply) => {
      await sendNewInvitationCode(app.deps, request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    AuthRoute.InvitationAccept,
    { schema: { body: InvitationAcceptance, response: { 200: Session, 422: Problem } } },
    request => acceptInvitation(app.deps, request.body)
  );
}
