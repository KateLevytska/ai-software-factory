import { describe, it, expect } from 'vitest';
import { findTriggerElement } from './find-trigger-element.util';

/** Dispatches a click on `inner` and returns what the util finds while a listener of `host` runs. */
function findOnClick(host: HTMLElement, inner: HTMLElement): EventTarget | null {
  let found: EventTarget | null = null;
  host.addEventListener('click', event => (found = findTriggerElement(event)));
  inner.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return found;
}

describe('findTriggerElement', () => {
  it('F-13 AC-3: finds the real button inside a host that has no box of its own', () => {
    const host = document.createElement('ht-button');
    host.innerHTML = '<button type="button"><span>Ще</span></button>';

    const found = findOnClick(host, host.querySelector('span') as HTMLElement);

    expect(found).toBe(host.querySelector('button'));
  });

  it('F-13 AC-3: finds the link a press landed on', () => {
    const host = document.createElement('div');
    host.innerHTML = '<a href="/"><b>Готелі</b></a>';

    expect(findOnClick(host, host.querySelector('b') as HTMLElement)).toBe(host.querySelector('a'));
  });

  it('F-13 AC-3: falls back to the element the listener is on when no button or link is hit', () => {
    const host = document.createElement('div');
    host.innerHTML = '<p>text</p>';

    expect(findOnClick(host, host.querySelector('p') as HTMLElement)).toBe(host);
  });
});
