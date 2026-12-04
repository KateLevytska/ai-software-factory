// HTTP of staff accounts: admins only (BKG-STAFF-001).
import { sendCreated, sendNoContent } from '../../core/replies.ts';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { Problem, DENIED_RESPONSES } from '../../core/errors.ts';
import { readPrincipal, Role, allowRoles } from '../../core/security.ts';
import { StaffIds, StaffInput, StaffList, StaffMember, StaffQuery } from './schemas.ts';
import { addStaffMember, changeStaffStatus, listStaffMembers, StaffAction } from './service.ts';

enum StaffRoute {
  Staff = '/admin/staff',
  Block = '/admin/staff/block',
  Unblock = '/admin/staff/unblock',
  Archive = '/admin/staff/archive',
}

const ADMIN = allowRoles(Role.Admin);
const TAGS = { tags: ['admin'], security: [{ bearer: [] }] };
const ACTION_SCHEMA = {
  ...TAGS,
  body: StaffIds,
  response: { 204: {}, ...DENIED_RESPONSES, 404: Problem, 409: Problem, 422: Problem },
};

export async function registerStaffRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  const handleStaffAction =
    (action: StaffAction) =>
    async (request: FastifyRequest<{ Body: StaffIds }>, reply: FastifyReply) => {
      const admin = readPrincipal(request);
      await changeStaffStatus(app.deps, { admin, action, ids: request.body.ids });
      return sendNoContent(reply);
    };
  api.get(
    StaffRoute.Staff,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        querystring: StaffQuery,
        response: { 200: StaffList, ...DENIED_RESPONSES, 422: Problem },
      },
    },
    async request => ({ items: await listStaffMembers(app.deps, request.query.archived) })
  );
  api.post(
    StaffRoute.Staff,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        body: StaffInput,
        response: { 201: StaffMember, ...DENIED_RESPONSES, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) => sendCreated(reply, await addStaffMember(app.deps, request.body))
  );
  api.post(
    StaffRoute.Block,
    { ...ADMIN, schema: ACTION_SCHEMA },
    handleStaffAction(StaffAction.Block)
  );
  api.post(
    StaffRoute.Unblock,
    { ...ADMIN, schema: ACTION_SCHEMA },
    handleStaffAction(StaffAction.Unblock)
  );
  api.post(
    StaffRoute.Archive,
    { ...ADMIN, schema: ACTION_SCHEMA },
    handleStaffAction(StaffAction.Archive)
  );
}
