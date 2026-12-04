import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { readPrincipal, requirePrincipal, requireRole, Role } from '../../core/security.ts';
import {
  Notification,
  NotificationPage,
  NotificationParams,
  NotificationQuery,
  UnreadNotifications,
} from './schemas.ts';
import {
  getUnreadNotifications,
  listNotifications,
  readAllNotifications,
  readNotification,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum NotificationRoute {
  List = '/notifications',
  Unread = '/notifications/unread',
  Read = '/notifications/:notificationId/read',
  ReadAll = '/notifications/read-all',
}

/** Customers and receptionists receive notifications; an admin has none (BKG-NTF-001): 403. */
const RECIPIENTS_ONLY = [requirePrincipal, requireRole(Role.Customer, Role.Receptionist)];

export async function registerNotificationRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.get(
    NotificationRoute.List,
    {
      preHandler: RECIPIENTS_ONLY,
      schema: {
        querystring: NotificationQuery,
        response: { 200: NotificationPage, 401: Problem, 403: Problem, 422: Problem },
      },
    },
    async request => listNotifications(app.deps, readPrincipal(request), request.query)
  );

  api.get(
    NotificationRoute.Unread,
    {
      preHandler: RECIPIENTS_ONLY,
      schema: { response: { 200: UnreadNotifications, 401: Problem, 403: Problem } },
    },
    async request => getUnreadNotifications(app.deps, readPrincipal(request))
  );

  api.post(
    NotificationRoute.Read,
    {
      preHandler: RECIPIENTS_ONLY,
      schema: {
        params: NotificationParams,
        response: { 200: Notification, 401: Problem, 403: Problem, 404: Problem },
      },
    },
    async request =>
      readNotification(app.deps, readPrincipal(request), request.params.notificationId)
  );

  api.post(
    NotificationRoute.ReadAll,
    {
      preHandler: RECIPIENTS_ONLY,
      schema: { response: { 204: Type.Null(), 401: Problem, 403: Problem } },
    },
    async (request, reply) => {
      await readAllNotifications(app.deps, readPrincipal(request));
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );
}
