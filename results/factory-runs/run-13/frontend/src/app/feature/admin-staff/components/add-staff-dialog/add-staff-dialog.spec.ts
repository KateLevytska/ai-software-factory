import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { AddStaffDialog } from './add-staff-dialog';

describe('AddStaffDialog', () => {
  let fixture: ComponentFixture<AddStaffDialog>;

  beforeEach(async () => {
    setFakeBrowserApis();
    fixture = TestBed.createComponent(AddStaffDialog);
    await fixture.whenStable();
  });

  afterEach(() =>
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove())
  );

  it('F-36 AC-2: opens with the e-mail and the role, no hotel yet, and «Додати» off until they are valid', () => {
    const dialog = document.body.querySelector('[role="dialog"]')!;
    expect(dialog.querySelector('input[type="email"]')).not.toBeNull();
    expect(dialog.querySelectorAll('[role="combobox"]')).toHaveLength(1);
    const add = [...dialog.querySelectorAll('button')].find(
      button => button.textContent?.trim() === 'Додати'
    );
    expect(add?.disabled).toBe(true);
  });

  it('F-36 AC-2: the cancel button closes it without sending anything', () => {
    let closed = 0;
    let sent = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.componentInstance.submitted.subscribe(() => sent++);
    const cancel = [...document.body.querySelectorAll('[role="dialog"] button')].find(
      button => button.textContent?.trim() === 'Скасувати'
    ) as HTMLButtonElement;
    cancel.click();
    expect(closed).toBe(1);
    expect(sent).toBe(0);
  });
});
