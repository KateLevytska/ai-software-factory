import { describe, it, expect } from 'vitest';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import type { LeaveGuarded } from './leave-guarded.model';
import { unsavedChangesGuard } from './unsaved-changes.guard';

const route = {} as ActivatedRouteSnapshot;
const state = {} as RouterStateSnapshot;

describe('unsavedChangesGuard', () => {
  it('F-34 AC-5: lets a page without unsaved changes go', () => {
    const page: LeaveGuarded = { confirmLeave: () => true };

    expect(unsavedChangesGuard(page, route, state, state)).toBe(true);
  });

  it('F-34 AC-5: leaves the decision to the answer of the page’s question', async () => {
    const stay: LeaveGuarded = { confirmLeave: () => Promise.resolve(false) };
    const leave: LeaveGuarded = { confirmLeave: () => Promise.resolve(true) };

    expect(await unsavedChangesGuard(stay, route, state, state)).toBe(false);
    expect(await unsavedChangesGuard(leave, route, state, state)).toBe(true);
  });
});
