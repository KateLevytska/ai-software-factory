import { RECEPTION_CONFIG } from '../reception.config';
import type { DeskCriteria } from '../models/desk.model';
import { buildDeskQuery } from './build-desk-query.util';

type ParamValue = string | number | readonly string[];

/** The API's query for the list (BKG-DESK-001): the filter as the URL says it, the page counted from 0 and `size` always; the booking of a notification is no query. */
export function buildDeskParams(criteria: DeskCriteria): Record<string, ParamValue> {
  return {
    ...buildDeskQuery({ ...criteria, bookingId: null }),
    page: criteria.page - 1,
    size: RECEPTION_CONFIG.pageSize,
  };
}
