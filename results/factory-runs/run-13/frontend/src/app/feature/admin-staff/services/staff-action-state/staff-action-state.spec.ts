import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { StaffRole, StaffStatus } from '@shared/api/generated/api-models';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { StaffAction } from '../../models/staff-action.enum';
import type { StaffRowViewModel } from '../../models/staff.model';
import { StaffService } from '../staff-service/staff-service';
import { StaffActionState } from './staff-action-state';

const ROW: StaffRowViewModel = {
  id: 'r-1',
  name: 'Марія Коваль',
  hasName: true,
  isSelf: false,
  email: 'maria@mail.com',
  role: StaffRole.Receptionist,
  label: 'Марія Коваль',
  roleText: 'Рецепціоніст',
  hotelText: '—',
  createdText: '',
  status: StaffStatus.Active,
  statusText: '',
  badge: BadgeVariant.Success,
  lastSignInText: '',
  hasSignedIn: true,
};

function createState() {
  const calls: { action: StaffAction; ids: readonly string[] }[] = [];
  const toasts: string[] = [];
  let done = 0;
  TestBed.configureTestingModule({
    providers: [
      {
        provide: StaffService,
        useValue: {
          change: (action: StaffAction, ids: readonly string[]) => (
            calls.push({ action, ids }),
            of({ items: [] })
          ),
        },
      },
      {
        provide: ToastService,
        useValue: {
          showSuccess: (title: string) => toasts.push(title),
          showError: (title: string) => toasts.push(title),
        },
      },
    ],
  });
  const state = TestBed.runInInjectionContext(
    () => new StaffActionState(signal([ROW]), () => done++)
  );
  return { state, calls, toasts, done: () => done };
}

describe('StaffActionState', () => {
  it('F-36 AC-3: asks first: nothing is sent until the question is confirmed @BKG-STAFF-001', () => {
    const { state, calls } = createState();
    state.ask(StaffAction.Archive);
    expect(state.asking()).toBe(true);
    expect(state.question().title).toBe('Архівувати акаунти?');
    state.close(false);
    expect(state.asking()).toBe(false);
    expect(calls).toEqual([]);
  });

  it('F-36 AC-3: confirming sends the chosen ids, says it is done, closes and tells the page @BKG-STAFF-001', () => {
    const { state, calls, toasts, done } = createState();
    state.ask(StaffAction.Block);
    state.confirm();
    expect(calls).toEqual([{ action: StaffAction.Block, ids: ['r-1'] }]);
    expect(toasts).toEqual(['Акаунти заблоковано']);
    expect(state.asking()).toBe(false);
    expect(done()).toBe(1);
  });
});
