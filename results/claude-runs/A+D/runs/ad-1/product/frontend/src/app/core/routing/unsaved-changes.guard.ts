import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';

/** A page whose form may hold changes not saved yet. */
export interface HoldsUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/** What leaving with changes asks (DEF-UI-14). */
export const UNSAVED_CHANGES_TEXT = {
  header: 'Вийти без збереження?',
  message: 'Зміни на цій сторінці не збережено — вони пропадуть.',
  accept: 'Вийти',
  reject: 'Залишитися',
} as const;

/** Leaving a form with changes asks first (BKG-RES-003): nothing asked when nothing changed. */
export const unsavedChangesGuard: CanDeactivateFn<HoldsUnsavedChanges> = component =>
  !component.hasUnsavedChanges() ||
  inject(ConfirmService).ask({ ...UNSAVED_CHANGES_TEXT, danger: true });
