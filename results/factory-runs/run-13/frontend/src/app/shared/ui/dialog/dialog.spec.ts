import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogVariant } from '@shared/models/dialog-variant.enum';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { DIALOG_PARTS, DIALOG_TEXT } from './dialog.constants';
import { Dialog } from './dialog';

@Component({
  imports: [Dialog],
  template: `<button id="opener" type="button" (click)="open.set(true)">Відкрити</button>
    <ht-dialog [(open)]="open" [variant]="variant()" [dismissable]="dismissable()">
      <span slot="title">Деталі номера</span>
      <p>Вміст діалогу</p>
      <button slot="footer" type="button">Закрити вікно</button>
      <button slot="footer" type="button">Зберегти</button>
    </ht-dialog>`,
})
class Host {
  readonly open = signal(true);
  readonly variant = signal(DialogVariant.Default);
  readonly dismissable = signal(true);
}

describe('Dialog', () => {
  let fixture: ComponentFixture<Host>;

  const readRoot = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');
  const readMask = (): HTMLElement => readRoot()?.parentElement as HTMLElement;
  const readHeader = (): HTMLElement =>
    readRoot()?.querySelector('h2')?.parentElement as HTMLElement;
  const readCloseButton = (): HTMLButtonElement =>
    readRoot()?.querySelector(`button[aria-label="${DIALOG_TEXT.close}"]`) as HTMLButtonElement;

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    // The test browser lays nothing out, so no element has an offset parent and the library finds no
    // visible control to focus: every element has one here, as in a real page.
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
      configurable: true,
      get(this: HTMLElement) {
        return this.parentElement;
      },
    });
    await TestBed.configureTestingModule({}).compileComponents();
    fixture = TestBed.createComponent(Host);
    await waitUntilSettled();
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'offsetParent');
    fixture.destroy();
    // The test browser plays no animation, so a closed dialog's mask stays in the page.
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
  });

  it('F-11 AC-3: is a modal dialog named by its heading: an h2 that the dialog points to', () => {
    const root = readRoot() as HTMLElement;
    const heading = root.querySelector('h2') as HTMLElement;

    expect(root.getAttribute('aria-modal')).toBe('true');
    expect(heading.textContent?.trim()).toBe('Деталі номера');
    expect(heading.id).not.toBe('');
    expect(root.getAttribute('aria-labelledby')).toBe(heading.id);
  });

  it('F-11 AC-1: draws the template — the mask, the header with the heading and one close button, the content and the footer with the slot’s buttons', () => {
    const parts = DIALOG_PARTS[DialogVariant.Default];
    const root = readRoot() as HTMLElement;

    for (const name of parts.mask.split(' '))
      expect(readMask().classList.contains(name)).toBe(true);
    for (const name of parts.root.split(' ')) expect(root.classList.contains(name)).toBe(true);
    for (const name of parts.header.split(' '))
      expect(readHeader().classList.contains(name)).toBe(true);
    for (const name of parts.title.split(' '))
      expect(root.querySelector('h2')?.classList.contains(name)).toBe(true);
    // Only the template's close button: the library's maximise button is not shown.
    expect(readHeader().querySelectorAll('button')).toHaveLength(1);
    expect(readCloseButton().querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/times.svg#icon'
    );
    for (const name of parts.closeButton.split(' '))
      expect(readCloseButton().classList.contains(name)).toBe(true);
    const content = [...root.children].find(part => part.textContent?.includes('Вміст діалогу'));
    expect(content?.className).toContain('p-4');
    expect(content?.textContent).toContain('Вміст діалогу');
    expect(
      [...root.querySelectorAll('button')].map(button => button.textContent?.trim()).filter(Boolean)
    ).toEqual(['Закрити вікно', 'Зберегти']);
  });

  it('F-11 AC-1: lies over the page: its mask is fixed to the screen and its root is a column', () => {
    expect(readMask().style.position).toBe('fixed');
    expect(readRoot()?.style.flexDirection).toBe('column');
  });

  it('F-11 AC-1: the wide variant is 48 rem and scrolls its content inside it, with its own classes', async () => {
    fixture.componentInstance.variant.set(DialogVariant.Wide);
    await waitUntilSettled();
    const root = readRoot() as HTMLElement;

    for (const name of DIALOG_PARTS[DialogVariant.Wide].root.split(' '))
      expect(root.classList.contains(name)).toBe(true);
    expect(root.classList.contains('max-w-3xl')).toBe(true);
    expect(root.classList.contains('max-w-lg')).toBe(false);
    const content = [...root.children].find(part => part.textContent?.includes('Вміст діалогу'));
    expect(content?.classList.contains('overflow-y-auto')).toBe(true);
  });

  it('F-11 AC-3: × closes it, and Escape and a click outside on the mask close it too', async () => {
    readCloseButton().click();
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentInstance.open.set(true);
    await waitUntilSettled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentInstance.open.set(true);
    await waitUntilSettled();
    readMask().dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    readMask().click();
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('F-30 AC-2: a dialog that is not dismissable has no × and stays open on Escape and a click outside', async () => {
    fixture.componentInstance.dismissable.set(false);
    await waitUntilSettled();

    expect(readCloseButton()).toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    readMask().dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    readMask().click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(true);
  });

  it('F-11 AC-3: gives the focus back to the control that opened it when it closes', async () => {
    fixture.componentInstance.open.set(false);
    await waitUntilSettled();
    const opener = fixture.nativeElement.querySelector('#opener') as HTMLButtonElement;
    document.body.appendChild(opener);
    opener.focus();

    opener.click();
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(true);
    (document.activeElement as HTMLElement).blur();

    readCloseButton().click();
    await waitUntilSettled();

    expect(document.activeElement).toBe(opener);
  });

  it('F-11 AC-3: puts the focus inside it as it opens: on its first control, not left on the page behind', () => {
    const root = readRoot() as HTMLElement;

    expect(root.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(root.querySelector('button[slot="footer"]'));
    expect(root.hasAttribute('pfocustrap')).toBe(true);
  });
});
