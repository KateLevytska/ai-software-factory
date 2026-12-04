// HTTP of notifications: the roles that receive them only — a customer and a receptionist (BKG-NTF-001).
import { sendNoContent } from '../../core/replies.ts';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem, DENIED_RESPONSES } from '../../core/errors.ts';
import { readPrincipal, Role, allowRoles } from '../../core/security.ts';
import { IdParams } from '../../core/validation.ts';
import { NotificationPage, NotificationsQuery, UnreadCount } from './schemas.ts';
import {
  countMyUnread,
  listMyNotifications,
  readAllNotifications,
  readNotification,
} from './service.ts';

enum NotificationRoute {
  List = '/notifications',
  Unread = '/notifications/unread-count',
  Read = '/notifications/:id/read',
  ReadAll = '/notifications/read-all',
}

const RECIPIENT = allowRoles(Role.Customer, Role.Receptionist);
const NOTIFICATIONS = { tags: ['notifications'], security: [{ bearer: [] }] };

export async function registerNotificationRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.get(
    NotificationRoute.List,
    {
      ...RECIPIENT,
      schema: {
        ...NOTIFICATIONS,
        querystring: NotificationsQuery,
        response: { 200: NotificationPage, ...DENIED_RESPONSES, 422: Problem },
      },
    },
    async request => listMyNotifications(app.deps, readPrincipal(request), request.query)
  );
  api.get(
    NotificationRoute.Unread,
    {
      ...RECIPIENT,
      schema: { ...NOTIFICATIONS, response: { 200: UnreadCount, ...DENIED_RESPONSES } },
    },
    async request => ({ count: await countMyUnread(app.deps, readPrincipal(request)) })
  );
  api.post(
    NotificationRoute.Read,
    {
      ...RECIPIENT,
      schema: {
        ...NOTIFICATIONS,
        params: IdParams,
        response: { 204: {}, ...DENIED_RESPONSES, 404: Problem },
      },
    },
    async (request, reply) => {
      await readNotification(app.deps, readPrincipal(request), request.params.id);
      return sendNoContent(reply);
    }
  );
  api.post(
    NotificationRoute.ReadAll,
    { ...RECIPIENT, schema: { ...NOTIFICATIONS, response: { 204: {}, ...DENIED_RESPONSES } } },
    async (request, reply) => {
      await readAllNotifications(app.deps, readPrincipal(request));
      return sendNoContent(reply);
    }
  );
}
