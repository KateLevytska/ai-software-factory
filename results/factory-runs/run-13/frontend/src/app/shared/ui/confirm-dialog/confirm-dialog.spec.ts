import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { BUTTON_PARTS } from '@shared/ui/button/button.constants';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { DIALOG_TEXT } from '@shared/ui/dialog/dialog.constants';
import { CONFIRM_DIALOG_TEXT } from './confirm-dialog.constants';
import { ConfirmDialog } from './confirm-dialog';

@Component({
  imports: [ConfirmDialog],
  template: `<ht-confirm-dialog
    [(open)]="open"
    [variant]="variant()"
    [busy]="busy()"
    (confirmed)="confirmed.set(confirmed() + 1)"
  >
    <span slot="title">Підтвердити бронювання?</span>
    Бронювання буде підтверджено.
    <span slot="confirm">Підтвердити</span>
  </ht-confirm-dialog>`,
})
class Host {
  readonly open = signal(true);
  readonly variant = signal(ConfirmDialogVariant.Default);
  readonly busy = signal(false);
  readonly confirmed = signal(0);
}

@Component({
  imports: [ConfirmDialog],
  template: `<ht-confirm-dialog [open]="true" [variant]="variant">
    <span slot="title">Скасувати бронювання?</span>
    Бронювання буде скасовано.
    <span slot="cancel">Назад</span>
    <span slot="confirm">Скасувати</span>
  </ht-confirm-dialog>`,
})
class CancellationHost {
  readonly variant = ConfirmDialogVariant.Danger;
}

describe('ConfirmDialog', () => {
  let fixture: ComponentFixture<Host>;

  const readRoot = (): HTMLElement => document.body.querySelector('[role="dialog"]') as HTMLElement;
  const readFooterButtons = (): HTMLButtonElement[] =>
    [...readRoot().querySelectorAll<HTMLButtonElement>('button')].filter(
      button => button.getAttribute('aria-label') !== DIALOG_TEXT.close
    );

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({}).compileComponents();
    fixture = TestBed.createComponent(Host);
    await waitUntilSettled();
  });

  afterEach(() => {
    fixture.destroy();
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
  });

  it('F-11 AC-2: has two buttons — the cancelling «Скасувати» first, the action’s own word second — under the question and a heading that names it', () => {
    const buttons = readFooterButtons();
    const heading = readRoot().querySelector('h2') as HTMLElement;

    expect(buttons.map(button => button.textContent?.trim())).toEqual([
      CONFIRM_DIALOG_TEXT.cancel,
      'Підтвердити',
    ]);
    expect(heading.textContent?.trim()).toBe('Підтвердити бронювання?');
    expect(readRoot().getAttribute('aria-labelledby')).toBe(heading.id);
    expect(readRoot().querySelector('p')?.textContent?.trim()).toBe(
      'Бронювання буде підтверджено.'
    );
  });

  it('F-11 AC-2: says «Назад» instead of «Скасувати» when the screen gives the word, so a cancelling action and its cancel never read the same', async () => {
    fixture.destroy();
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
    const cancellation = TestBed.createComponent(CancellationHost);
    await cancellation.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await cancellation.whenStable();

    expect(readFooterButtons().map(button => button.textContent?.trim())).toEqual([
      'Назад',
      'Скасувати',
    ]);
    cancellation.destroy();
  });

  it('F-11 AC-1: the default variant confirms in the filled look, the danger variant in the danger look; the other button is outlined', async () => {
    const [cancel, confirm] = readFooterButtons();
    for (const name of BUTTON_PARTS[ButtonVariant.Primary].root.split(' '))
      expect(confirm.classList.contains(name)).toBe(true);
    for (const name of BUTTON_PARTS[ButtonVariant.Secondary].root.split(' '))
      expect(cancel.classList.contains(name)).toBe(true);

    fixture.componentInstance.variant.set(ConfirmDialogVariant.Danger);
    await waitUntilSettled();

    for (const name of BUTTON_PARTS[ButtonVariant.Danger].root.split(' '))
      expect(readFooterButtons()[1].classList.contains(name)).toBe(true);
  });

  it('F-11 AC-2: the action button emits once and does not close it; the page closes it after acting', () => {
    readFooterButtons()[1].click();

    expect(fixture.componentInstance.confirmed()).toBe(1);
    expect(fixture.componentInstance.open()).toBe(true);
  });

  it('F-11 AC-2: «Скасувати» closes it without acting', async () => {
    readFooterButtons()[0].click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
    expect(fixture.componentInstance.confirmed()).toBe(0);
  });

  it('F-11 AC-2: ×, Escape and a click outside close it without acting', async () => {
    const readClose = (): HTMLButtonElement =>
      readRoot().querySelector(`button[aria-label="${DIALOG_TEXT.close}"]`) as HTMLButtonElement;
    readClose().click();
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentInstance.open.set(true);
    await waitUntilSettled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentInstance.open.set(true);
    await waitUntilSettled();
    const mask = readRoot().parentElement as HTMLElement;
    mask.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    mask.click();
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(false);
    expect(fixture.componentInstance.confirmed()).toBe(0);
  });

  it('F-11 AC-2: while the action runs its button is busy and disabled, so a second press sends nothing', async () => {
    fixture.componentInstance.busy.set(true);
    await waitUntilSettled();
    const confirm = readFooterButtons()[1];

    expect(confirm.disabled).toBe(true);
    expect(confirm.getAttribute('aria-busy')).toBe('true');
    confirm.click();
    expect(fixture.componentInstance.confirmed()).toBe(0);
  });

  it('F-30 AC-2: while the action runs the second button is disabled and Escape and a click outside leave the question open', async () => {
    fixture.componentInstance.busy.set(true);
    await waitUntilSettled();
    const cancel = readFooterButtons()[0];

    expect(cancel.disabled).toBe(true);
    cancel.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const mask = readRoot().parentElement as HTMLElement;
    mask.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    mask.click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(true);
    expect(readRoot()).not.toBeNull();
  });
});
