import type { CanDeactivateFn } from '@angular/router';
import type { LeaveGuarded } from './leave-guarded.model';

/** Leaves a page only as far as it allows: a form with unsaved changes asks first and the answer decides. */
export const unsavedChangesGuard: CanDeactivateFn<LeaveGuarded> = page => page.confirmLeave();
