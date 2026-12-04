import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PasswordChangeInput } from '@shared/api/generated/api-models';
import { submitForm, typeInto } from '../../../../testing/form-fixtures';
import { PROFILE_TEXT } from '../../models/profile.constants';
import { PasswordDialog } from './password-dialog';

describe('PasswordDialog', () => {
  it('F-07 AC-5: sends the current password and the new one with its confirmation @DEF-ACC-05', async () => {
    await TestBed.configureTestingModule({ imports: [PasswordDialog] }).compileComponents();
    const fixture = TestBed.createComponent(PasswordDialog);
    const saved: PasswordChangeInput[] = [];
    fixture.componentInstance.saved.subscribe(value => saved.push(value));
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
    const body = document.body;
    typeInto(body, PROFILE_TEXT.currentPassword, 'Hotel#2026');
    typeInto(body, PROFILE_TEXT.newPassword, 'Newpass#2027');
    typeInto(body, PROFILE_TEXT.confirmPassword, 'Newpass#2027');
    await fixture.whenStable();
    submitForm(body);
    await fixture.whenStable();
    expect(saved).toEqual([
      { currentPassword: 'Hotel#2026', password: 'Newpass#2027', confirmPassword: 'Newpass#2027' },
    ]);
  });
});
