import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { submitForm, typeInto } from '../../../../testing/form-fixtures';
import { PROFILE_TEXT } from '../../models/profile.constants';
import { EmailDialog } from './email-dialog';

describe('EmailDialog', () => {
  it('F-07 AC-5: asks for a code to the new address, then for the code @DEF-ACC-09', async () => {
    await TestBed.configureTestingModule({ imports: [EmailDialog] }).compileComponents();
    const fixture = TestBed.createComponent(EmailDialog);
    const requested: string[] = [];
    const entered: string[] = [];
    fixture.componentInstance.codeRequested.subscribe(email => requested.push(email));
    fixture.componentInstance.codeEntered.subscribe(code => entered.push(code));
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
    typeInto(document.body, PROFILE_TEXT.email, 'new@mail.ua');
    await fixture.whenStable();
    submitForm(document.body);
    await fixture.whenStable();
    expect(requested).toEqual(['new@mail.ua']);
    fixture.componentRef.setInput('sentTo', 'new@mail.ua');
    await fixture.whenStable();
    expect(document.body.textContent).toContain(PROFILE_TEXT.codeSent('new@mail.ua'));
    typeInto(document.body, PROFILE_TEXT.code, '123456');
    await fixture.whenStable();
    submitForm(document.body);
    await fixture.whenStable();
    expect(entered).toEqual(['123456']);
  });
});
