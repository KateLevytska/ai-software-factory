import { describe, it, expect, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { UNSAVED_CHANGES_TEXT, unsavedChangesGuard } from './unsaved-changes.guard';

describe('unsavedChangesGuard', () => {
  function tryLeaving(changed: boolean): unknown {
    return TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(
        { hasUnsavedChanges: () => changed },
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot
      )
    );
  }

  it('F-09 AC-6: lets a form without changes go and asks before one with changes is left @BKG-RES-003', async () => {
    TestBed.configureTestingModule({ providers: [ConfirmationService] });
    const ask = vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue(false);
    expect(tryLeaving(false)).toBe(true);
    expect(ask).not.toHaveBeenCalled();
    expect(await tryLeaving(true)).toBe(false);
    expect(ask).toHaveBeenCalledWith(
      expect.objectContaining({ header: UNSAVED_CHANGES_TEXT.header })
    );
  });
});
