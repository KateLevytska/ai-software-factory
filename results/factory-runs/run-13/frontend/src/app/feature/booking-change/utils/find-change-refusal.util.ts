import { HttpStatusCode } from '@angular/common/http';
import type { AppError } from '@core/errors/app-error.model';
import { RuleId } from '@core/config/rule-id.enum';
import { ChangeRefusal } from '../models/change-refusal.enum';

/** What a refused change means (UC-9, UC-17): a 409 naming BKG-LC-002 is the closed window, any other 409 a room taken meanwhile. */
export function findChangeRefusal(error: AppError): ChangeRefusal {
  if (error.status !== HttpStatusCode.Conflict) return ChangeRefusal.Other;
  return error.rule === RuleId.BkgLc002 ? ChangeRefusal.WindowClosed : ChangeRefusal.RoomTaken;
}
