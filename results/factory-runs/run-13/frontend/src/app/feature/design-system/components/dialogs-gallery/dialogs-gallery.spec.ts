import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { DialogVariant } from '@shared/models/dialog-variant.enum';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { CARD_SAMPLE_TEXT } from '../../models/card-samples.constants';
import { DIALOG_SAMPLE_TEXT } from '../../models/dialog-samples.constants';
import { DialogsGallery } from './dialogs-gallery';

/** The words of a confirmation's two buttons, not its × (which has a name and no words). */
function readButtonWords(confirmation: Element): (string | undefined)[] {
  return [...confirmation.querySelectorAll('button')]
    .filter(button => !button.getAttribute('aria-label'))
    .map(button => button.textContent?.trim());
}

describe('DialogsGallery', () => {
  let fixture: ComponentFixture<DialogsGallery>;
  let element: HTMLElement;

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ providers: [MessageService] }).compileComponents();
    fixture = TestBed.createComponent(DialogsGallery);
    element = fixture.nativeElement;
    await waitUntilSettled();
    await waitUntilSettled();
  });

  afterEach(() => fixture.destroy());

  it('F-11 AC-1: shows a section for each of the three components, headed by its tag', () => {
    expect(
      [...element.querySelectorAll('h2[id^="gallery-section-"]')].map(heading =>
        heading.textContent?.trim()
      )
    ).toEqual(['ht-dialog', 'ht-confirm-dialog', 'ht-toast']);
  });

  it('F-11 AC-1: shows the dialog in each of its variants, in the flow, the wide one holding content to scroll', () => {
    const dialogs = [...element.querySelectorAll('ht-dialog')].filter(
      dialog => !dialog.closest('ht-confirm-dialog')
    );

    expect(dialogs).toHaveLength(Object.values(DialogVariant).length);
    expect(dialogs.map(dialog => dialog.querySelector('h2')?.textContent?.trim())).toEqual([
      DIALOG_SAMPLE_TEXT.title,
      DIALOG_SAMPLE_TEXT.title,
    ]);
    expect(dialogs[0].querySelector('[role="dialog"]')?.classList.contains('max-w-lg')).toBe(true);
    expect(dialogs[1].querySelector('[role="dialog"]')?.classList.contains('max-w-3xl')).toBe(true);
    expect(dialogs[1].querySelectorAll('p').length).toBeGreaterThan(
      dialogs[0].querySelectorAll('p').length
    );
  });

  it('F-11 AC-1: shows the confirmation in both variants: «Скасувати» with the filled action, and «Назад» with the danger action', () => {
    const confirmations = [...element.querySelectorAll('ht-confirm-dialog')];

    expect(confirmations).toHaveLength(Object.values(ConfirmDialogVariant).length);
    expect(confirmations.map(readButtonWords)).toEqual([
      ['Скасувати', CARD_SAMPLE_TEXT.confirm],
      [DIALOG_SAMPLE_TEXT.back, 'Скасувати'],
    ]);
    const confirmButton = (index: number): HTMLElement =>
      confirmations[index].querySelectorAll<HTMLElement>('button')[2];
    expect(confirmButton(0).classList.contains('bg-primary')).toBe(true);
    expect(confirmButton(1).classList.contains('border-danger')).toBe(true);
  });

  it('F-11 AC-1: draws the dialogs and confirmations where they are, in the flow: no mask is fixed to the screen', () => {
    const masks = [...element.querySelectorAll('[role="dialog"]')].map(root => root.parentElement);

    expect(masks).toHaveLength(4);
    expect(masks.map(mask => mask?.style.position)).toEqual(Array(4).fill('relative'));
  });

  it('F-11 AC-1: puts each toast in a box of its own that holds it, so the list the library fixes to the screen corner stands under its label', () => {
    const boxes = [...element.querySelectorAll('ht-gallery-cell')].filter(cell =>
      cell.querySelector('ht-toast')
    );

    expect(boxes).toHaveLength(2);
    for (const cell of boxes) {
      const box = cell.querySelector('ht-toast')?.parentElement as HTMLElement;
      expect(box.classList.contains('transform-gpu')).toBe(true);
      expect(box.classList.contains('relative')).toBe(true);
      expect(box.querySelectorAll('[role="status"], [role="alert"]')).toHaveLength(1);
    }
  });

  it('F-11 AC-1: shows the toast in both kinds: a done status and an error alert, each with its title and detail', () => {
    const messages = [
      ...element.querySelectorAll('ht-toast [role="status"], ht-toast [role="alert"]'),
    ];

    expect(messages.map(message => message.getAttribute('role'))).toEqual(['status', 'alert']);
    expect(messages[0].textContent).toContain(DIALOG_SAMPLE_TEXT.toastDoneTitle);
    expect(messages[0].textContent).toContain(DIALOG_SAMPLE_TEXT.toastDoneDetail);
    expect(messages[1].textContent).toContain(DIALOG_SAMPLE_TEXT.toastErrorTitle);
    expect(messages[1].textContent).toContain(DIALOG_SAMPLE_TEXT.toastErrorDetail);
  });
});
