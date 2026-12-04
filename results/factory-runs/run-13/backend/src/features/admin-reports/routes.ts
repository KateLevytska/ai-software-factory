import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { requireAdmin } from '../../core/security.ts';
import { HotelsReport, ReportQuery, StaffReport } from './schemas.ts';
import { buildHotelsReport, buildStaffReport } from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum AdminReportRoute {
  Staff = '/admin/reports/staff',
  Hotels = '/admin/reports/hotels',
}

export async function registerAdminReportRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  const refused = { 401: Problem, 403: Problem, 404: Problem, 422: Problem };

  api.get(
    AdminReportRoute.Staff,
    {
      preHandler: requireAdmin,
      schema: { querystring: ReportQuery, response: { 200: StaffReport, ...refused } },
    },
    request => buildStaffReport(app.deps, request.query)
  );

  api.get(
    AdminReportRoute.Hotels,
    {
      preHandler: requireAdmin,
      schema: { querystring: ReportQuery, response: { 200: HotelsReport, ...refused } },
    },
    request => buildHotelsReport(app.deps, request.query)
  );
}
