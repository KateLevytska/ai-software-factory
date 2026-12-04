import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { readPrincipal, requirePrincipal, requireRole, Role } from '../../core/security.ts';
import {
  StaffIds,
  StaffInvite,
  StaffList,
  StaffListQuery,
  StaffMember,
  StaffPage,
} from './schemas.ts';
import {
  addStaffMember,
  moveStaffToArchive,
  blockStaff,
  listStaff,
  restoreStaff,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum AdminStaffRoute {
  List = '/admin/staff',
  Block = '/admin/staff/block',
  Unblock = '/admin/staff/unblock',
  Archive = '/admin/staff/archive',
}

export async function registerAdminStaffRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  const adminOnly = [requirePrincipal, requireRole(Role.Admin)];
  // What the staff operations answer when the request is refused before or by the use case.
  const refused = { 401: Problem, 403: Problem, 422: Problem };

  api.get(
    AdminStaffRoute.List,
    {
      preHandler: adminOnly,
      schema: {
        querystring: StaffListQuery,
        response: { 200: StaffPage, ...refused },
      },
    },
    request => listStaff(app.deps, request.query)
  );

  api.post(
    AdminStaffRoute.List,
    {
      preHandler: adminOnly,
      schema: {
        body: StaffInvite,
        response: { 201: StaffMember, 409: Problem, ...refused },
      },
    },
    async (request, reply) =>
      reply.code(HttpStatus.Created).send(await addStaffMember(app.deps, request.body))
  );

  const changes = [
    [AdminStaffRoute.Block, blockStaff],
    [AdminStaffRoute.Unblock, restoreStaff],
    [AdminStaffRoute.Archive, moveStaffToArchive],
  ] as const;
  for (const [path, change] of changes) {
    api.post(
      path,
      {
        preHandler: adminOnly,
        schema: {
          body: StaffIds,
          response: { 200: StaffList, 404: Problem, 409: Problem, ...refused },
        },
      },
      request => change(app.deps, readPrincipal(request), request.body)
    );
  }
}
