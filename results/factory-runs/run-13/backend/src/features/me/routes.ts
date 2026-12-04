import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { acceptPhotoBytes, PhotoBytes } from '../../core/photo-body.ts';
import { readPrincipal, requirePrincipal } from '../../core/security.ts';
import { EmailChange, EmailChangeCode, PasswordChange, Profile, ProfileUpdate } from './schemas.ts';
import {
  changePassword,
  confirmEmailChange,
  getProfile,
  replacePhoto,
  startEmailChange,
  updateProfile,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum MeRoute {
  Own = '/me',
  Photo = '/me/photo',
  Credentials = '/me/password',
  NewEmail = '/me/email-change',
  NewEmailConfirm = '/me/email-change/confirm',
}

/** The photo's body is raw bytes, so its route lives in a plugin of its own: the other routes of the feature take JSON. */
async function registerProfilePhotoRoute(app: FastifyInstance): Promise<void> {
  acceptPhotoBytes(app);
  app.withTypeProvider<TypeBoxTypeProvider>().put(
    MeRoute.Photo,
    {
      preHandler: requirePrincipal,
      schema: {
        body: PhotoBytes,
        response: { 200: Profile, 401: Problem, 413: Problem, 422: Problem },
      },
    },
    async request => replacePhoto(app.deps, readPrincipal(request), request.body)
  );
}

export async function registerMeRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.get(
    MeRoute.Own,
    { preHandler: requirePrincipal, schema: { response: { 200: Profile, 401: Problem } } },
    async request => getProfile(app.deps, readPrincipal(request))
  );

  api.put(
    MeRoute.Own,
    {
      preHandler: requirePrincipal,
      schema: { body: ProfileUpdate, response: { 200: Profile, 401: Problem, 422: Problem } },
    },
    async request => updateProfile(app.deps, readPrincipal(request), request.body)
  );

  api.put(
    MeRoute.Credentials,
    {
      preHandler: requirePrincipal,
      schema: { body: PasswordChange, response: { 204: Type.Null(), 401: Problem, 422: Problem } },
    },
    async (request, reply) => {
      await changePassword(app.deps, readPrincipal(request), request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    MeRoute.NewEmail,
    {
      preHandler: requirePrincipal,
      schema: {
        body: EmailChange,
        response: { 204: Type.Null(), 401: Problem, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) => {
      await startEmailChange(app.deps, readPrincipal(request), request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    MeRoute.NewEmailConfirm,
    {
      preHandler: requirePrincipal,
      schema: {
        body: EmailChangeCode,
        response: { 200: Profile, 401: Problem, 409: Problem, 422: Problem },
      },
    },
    async request => confirmEmailChange(app.deps, readPrincipal(request), request.body)
  );

  await app.register(registerProfilePhotoRoute);
}
