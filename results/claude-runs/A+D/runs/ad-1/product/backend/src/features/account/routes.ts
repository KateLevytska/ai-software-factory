// HTTP of accounts: /auth/* for sign-in and its codes, /me/* for the own profile.
import { sendCreated, sendNoContent } from '../../core/replies.ts';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { readPrincipal, requirePrincipal } from '../../core/security.ts';
import { PhotoBody } from '../../core/validation.ts';
import {
  CodeInput,
  EmailInput,
  InvitationInput,
  Me,
  PasswordChangeInput,
  PasswordResetInput,
  ProfileInput,
  RefreshInput,
  RegisterInput,
  Session,
  SignInInput,
} from './schemas.ts';
import {
  acceptInvitation,
  changePassword,
  changePhoto,
  confirmEmail,
  confirmEmailChange,
  readMe,
  refreshSession,
  register,
  startEmailChange,
  sendPasswordResetCode,
  sendEmailConfirmation,
  sendInvitationAgain,
  resetPassword,
  signIn,
  signOut,
  updateProfile,
} from './service.ts';

enum AccountRoute {
  Register = '/auth/register',
  Login = '/auth/login',
  Refresh = '/auth/refresh',
  Logout = '/auth/logout',
  Reset = '/auth/password-reset',
  ResetConfirm = '/auth/password-reset/confirm',
  InvitationAccept = '/auth/invitation/accept',
  InvitationResend = '/auth/invitation/resend',
  Profile = '/me',
  MePhoto = '/me/photo',
  Credentials = '/me/password',
  EmailConfirmation = '/me/email-confirmation',
  EmailConfirmationConfirm = '/me/email-confirmation/confirm',
  EmailChange = '/me/email-change',
  EmailChangeConfirm = '/me/email-change/confirm',
}

const AUTH = { tags: ['auth'] };
const ME = { tags: ['me'], security: [{ bearer: [] }] };

function registerAuthRoutes(app: FastifyInstance): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.post(
    AccountRoute.Register,
    {
      schema: {
        ...AUTH,
        body: RegisterInput,
        response: { 201: Session, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) => sendCreated(reply, await register(app.deps, request.body))
  );
  api.post(
    AccountRoute.Login,
    {
      schema: {
        ...AUTH,
        body: SignInInput,
        response: { 200: Session, 401: Problem, 403: Problem, 422: Problem, 429: Problem },
      },
    },
    async request => signIn(app.deps, request.ip, request.body)
  );
  api.post(
    AccountRoute.Refresh,
    {
      schema: {
        ...AUTH,
        body: RefreshInput,
        response: { 200: Session, 401: Problem, 422: Problem },
      },
    },
    async request => refreshSession(app.deps, request.body.refreshToken)
  );
  api.post(
    AccountRoute.Logout,
    { preHandler: requirePrincipal, schema: { ...ME, response: { 204: {}, 401: Problem } } },
    async (request, reply) => {
      await signOut(app.deps, readPrincipal(request));
      return sendNoContent(reply);
    }
  );
  api.post(
    AccountRoute.Reset,
    { schema: { ...AUTH, body: EmailInput, response: { 204: {}, 422: Problem } } },
    async (request, reply) => {
      await sendPasswordResetCode(app.deps, request.body.email);
      return sendNoContent(reply);
    }
  );
  api.post(
    AccountRoute.ResetConfirm,
    { schema: { ...AUTH, body: PasswordResetInput, response: { 204: {}, 422: Problem } } },
    async (request, reply) => {
      await resetPassword(app.deps, request.body);
      return sendNoContent(reply);
    }
  );
  api.post(
    AccountRoute.InvitationAccept,
    { schema: { ...AUTH, body: InvitationInput, response: { 200: Session, 422: Problem } } },
    async request => acceptInvitation(app.deps, request.body)
  );
  api.post(
    AccountRoute.InvitationResend,
    { schema: { ...AUTH, body: EmailInput, response: { 204: {}, 422: Problem } } },
    async (request, reply) => {
      await sendInvitationAgain(app.deps, request.body.email);
      return sendNoContent(reply);
    }
  );
}

function registerProfileRoutes(app: FastifyInstance): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.get(
    AccountRoute.Profile,
    { preHandler: requirePrincipal, schema: { ...ME, response: { 200: Me, 401: Problem } } },
    async request => readMe(app.deps, readPrincipal(request))
  );
  api.put(
    AccountRoute.Profile,
    {
      preHandler: requirePrincipal,
      schema: { ...ME, body: ProfileInput, response: { 200: Me, 401: Problem, 422: Problem } },
    },
    async request => updateProfile(app.deps, readPrincipal(request), request.body)
  );
  api.put(
    AccountRoute.MePhoto,
    {
      preHandler: requirePrincipal,
      schema: {
        ...ME,
        consumes: [...PRODUCT_CONFIG.photos.formats],
        body: PhotoBody,
        response: { 200: Me, 401: Problem, 413: Problem, 415: Problem, 422: Problem },
      },
    },
    async request => changePhoto(app.deps, readPrincipal(request), request.body)
  );
  api.post(
    AccountRoute.Credentials,
    {
      preHandler: requirePrincipal,
      schema: {
        ...ME,
        body: PasswordChangeInput,
        response: { 204: {}, 401: Problem, 422: Problem },
      },
    },
    async (request, reply) => {
      await changePassword(app.deps, readPrincipal(request), request.body);
      return sendNoContent(reply);
    }
  );
  registerEmailRoutes(app);
}

function registerEmailRoutes(app: FastifyInstance): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.post(
    AccountRoute.EmailConfirmation,
    { preHandler: requirePrincipal, schema: { ...ME, response: { 204: {}, 401: Problem } } },
    async (request, reply) => {
      await sendEmailConfirmation(app.deps, readPrincipal(request));
      return sendNoContent(reply);
    }
  );
  api.post(
    AccountRoute.EmailConfirmationConfirm,
    {
      preHandler: requirePrincipal,
      schema: { ...ME, body: CodeInput, response: { 200: Me, 401: Problem, 422: Problem } },
    },
    async request => confirmEmail(app.deps, readPrincipal(request), request.body.code)
  );
  api.post(
    AccountRoute.EmailChange,
    {
      preHandler: requirePrincipal,
      schema: {
        ...ME,
        body: EmailInput,
        response: { 204: {}, 401: Problem, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) => {
      await startEmailChange(app.deps, readPrincipal(request), request.body.email);
      return sendNoContent(reply);
    }
  );
  api.post(
    AccountRoute.EmailChangeConfirm,
    {
      preHandler: requirePrincipal,
      schema: {
        ...ME,
        body: CodeInput,
        response: { 200: Me, 401: Problem, 409: Problem, 422: Problem },
      },
    },
    async request => confirmEmailChange(app.deps, readPrincipal(request), request.body.code)
  );
}

export async function registerAccountRoutes(app: FastifyInstance): Promise<void> {
  registerAuthRoutes(app);
  registerProfileRoutes(app);
}
