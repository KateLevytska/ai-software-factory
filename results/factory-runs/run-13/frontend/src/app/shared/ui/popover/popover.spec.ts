import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { POPOVER_PARTS } from './popover.constants';
import { Popover } from './popover';

@Component({
  imports: [Popover],
  template: `<button id="trigger" type="button" (click)="popover().toggle($event)">Ціна</button>
    <ht-popover
      [invalid]="invalid()"
      ariaLabel="Ціна за ніч"
      (shown)="open.set(true)"
      (hidden)="open.set(false)"
    >
      <p id="slotted">Від і до</p>
      @if (withField()) {
        <input id="field" type="text" aria-label="Від" />
      }
    </ht-popover>
    <button id="other" type="button">Інша кнопка</button>
    <p id="outside">Решта сторінки</p>`,
})
class Host {
  readonly invalid = signal(false);
  readonly withField = signal(true);
  readonly open = signal(false);
  readonly popover = viewChild.required(Popover);
}

describe('Popover', () => {
  let fixture: ComponentFixture<Host>;
  let trigger: HTMLButtonElement;

  const readRoot = (): HTMLElement | null =>
    document.body.querySelector<HTMLElement>('[role="dialog"]');

  /** The panel closes after its leave animation: wait for the stable app and the animation's end. */
  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  const sendEscape = (): void => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    // Attached to the page, as it is in use: only then can an element hold the focus.
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
    trigger = (fixture.nativeElement as HTMLElement).querySelector('#trigger') as HTMLButtonElement;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('F-13 AC-1: opens over the page as the template draws it — a framed panel on canvas, its content in a padded column', async () => {
    expect(readRoot()).toBeNull();

    trigger.click();
    await waitUntilSettled();

    const root = readRoot() as HTMLElement;
    expect(root.parentElement).toBe(document.body);
    for (const name of POPOVER_PARTS.root.split(' '))
      expect(root.classList.contains(name)).toBe(true);
    expect(root.getAttribute('aria-label')).toBe('Ціна за ніч');
    const content = root.firstElementChild as HTMLElement;
    for (const name of POPOVER_PARTS.content.split(' '))
      expect(content.classList.contains(name)).toBe(true);
    expect(content.querySelector('#slotted')?.textContent).toBe('Від і до');
  });

  it('F-13 AC-3: Escape closes it', async () => {
    trigger.click();
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(true);

    sendEscape();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
    expect(readRoot()).toBeNull();
  });

  it('F-13 AC-3: a click outside closes a popover whose field is right', async () => {
    trigger.click();
    await waitUntilSettled();

    (document.getElementById('outside') as HTMLElement).click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
    expect(readRoot()).toBeNull();
  });

  it('F-13 AC-3: a popover whose field has an error stays open on a click outside, until the error is fixed', async () => {
    fixture.componentInstance.invalid.set(true);
    await fixture.whenStable();
    trigger.click();
    await waitUntilSettled();

    (document.getElementById('outside') as HTMLElement).click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(true);
    expect(readRoot()).not.toBeNull();

    fixture.componentInstance.invalid.set(false);
    await fixture.whenStable();
    (document.getElementById('outside') as HTMLElement).click();
    await waitUntilSettled();

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('F-13 AC-3: the trigger toggles it, and a screen can show it under a given element and hide it', async () => {
    trigger.click();
    await waitUntilSettled();
    trigger.click();
    await waitUntilSettled();
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentInstance.popover().show(trigger);
    await waitUntilSettled();
    expect(readRoot()).not.toBeNull();

    fixture.componentInstance.popover().hide();
    await waitUntilSettled();
    expect(readRoot()).toBeNull();
  });

  it('F-13 AC-3: opened from the trigger the focus moves into the panel — to its field — and Escape returns it to the trigger', async () => {
    trigger.focus();
    trigger.click();
    await waitUntilSettled();

    const field = document.getElementById('field');
    expect(document.activeElement).toBe(field);
    expect(readRoot()?.contains(document.activeElement)).toBe(true);

    sendEscape();
    await waitUntilSettled();

    expect(readRoot()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('F-13 AC-3: a panel with no control takes the focus itself, so the keyboard is in it and not on the page', async () => {
    fixture.componentInstance.withField.set(false);
    await fixture.whenStable();

    trigger.click();
    await waitUntilSettled();

    expect(document.activeElement).toBe(readRoot());
    expect(readRoot()?.getAttribute('tabindex')).toBe('-1');
  });

  it('F-13 AC-3: a panel shown by a screen without a press leaves the focus where it is', async () => {
    (document.getElementById('other') as HTMLElement).focus();

    fixture.componentInstance.popover().show(trigger);
    await waitUntilSettled();

    expect(readRoot()).not.toBeNull();
    expect(document.activeElement).toBe(document.getElementById('other'));
  });

  it('F-13 AC-3: a click outside onto another control does not take the focus back from it', async () => {
    trigger.click();
    await waitUntilSettled();
    const other = document.getElementById('other') as HTMLElement;

    other.focus();
    other.click();
    await waitUntilSettled();

    expect(readRoot()).toBeNull();
    expect(document.activeElement).toBe(other);
  });
});
