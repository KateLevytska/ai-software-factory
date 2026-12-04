import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { IsoDate } from '../../core/schemas.ts';
import { requireRole } from '../../core/auth.ts';
import { invalid } from '../../core/errors.ts';
import { daysBetween, isIsoDate } from '../../core/dates.ts';
import { HOTEL_COLUMNS, RECEPTIONIST_COLUMNS, hotelReport, receptionistReport, toCsv, type Period } from './reports.ts';

const PeriodQuery = Type.Object({ from: IsoDate, to: IsoDate });
const MAX_PERIOD_DAYS = 3 * 366;

function period(query: Period): Period {
  if (!isIsoDate(query.from)) throw invalid({ from: 'Вкажіть початок періоду' });
  if (!isIsoDate(query.to)) throw invalid({ to: 'Вкажіть кінець періоду' });
  if (query.to < query.from) throw invalid({ to: 'Кінець періоду має бути не раніше його початку' });
  if (daysBetween(query.from, query.to) > MAX_PERIOD_DAYS) throw invalid({ to: 'Звіт будується не більше ніж за три роки' });
  return query;
}

const csvName = (kind: string, { from, to }: Period) => `attachment; filename="report-${kind}-${from}-${to}.csv"`;

/** Reports for a period: per hotel and per receptionist, as JSON for the screen and as CSV files. */
export const reportRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const { db } = app.deps;

  app.addHook('onRequest', async (request) => {
    requireRole(request, 'admin');
  });

  app.get('/hotels', { schema: { querystring: PeriodQuery } }, async (request) => hotelReport(db, period(request.query)));

  app.get('/receptionists', { schema: { querystring: PeriodQuery } }, async (request) =>
    receptionistReport(db, period(request.query)),
  );

  app.get('/hotels.csv', { schema: { querystring: PeriodQuery } }, async (request, reply) => {
    const range = period(request.query);
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', csvName('hotels', range))
      .send(toCsv(HOTEL_COLUMNS, await hotelReport(db, range)));
  });

  app.get('/receptionists.csv', { schema: { querystring: PeriodQuery } }, async (request, reply) => {
    const range = period(request.query);
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', csvName('receptionists', range))
      .send(toCsv(RECEPTIONIST_COLUMNS, await receptionistReport(db, range)));
  });
};
