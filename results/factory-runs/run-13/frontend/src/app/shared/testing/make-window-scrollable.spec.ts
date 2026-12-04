import { describe, it, expect, afterEach } from 'vitest';
import { makeWindowScrollable, ScrollableWindow } from './make-window-scrollable';

const JUMP_PX = 900;

describe('makeWindowScrollable', () => {
  let browser: ScrollableWindow;
  let button: HTMLButtonElement;

  afterEach(() => {
    browser.stop();
    button.remove();
  });

  function makeButton(): HTMLButtonElement {
    const element = document.createElement('button');
    document.body.append(element);
    return element;
  }

  it('F-07 AC-3: starts at the top, and a scrollIntoView of an element carries the window to where a browser would', () => {
    browser = makeWindowScrollable(JUMP_PX);
    button = makeButton();
    expect(window.scrollY).toBe(0);

    button.scrollIntoView();

    expect(window.scrollY).toBe(JUMP_PX);
    expect(browser.readScrollTop()).toBe(JUMP_PX);
    expect(browser.scrolledIntoView).toEqual([button]);
  });

  it('F-07 AC-3: a focus without preventScroll carries the window, a focus with it leaves the window, and both really focus', () => {
    browser = makeWindowScrollable(JUMP_PX);
    button = makeButton();

    button.focus({ preventScroll: true });
    expect(document.activeElement).toBe(button);
    expect(browser.readScrollTop()).toBe(0);

    button.blur();
    button.focus();
    expect(document.activeElement).toBe(button);
    expect(browser.readScrollTop()).toBe(JUMP_PX);
    expect(browser.focused.map(call => call.options?.preventScroll)).toEqual([true, undefined]);
  });

  it('F-07 AC-3: scrollTo puts the window where it is told and is recorded; stopping gives the window back at the top', () => {
    browser = makeWindowScrollable(JUMP_PX);
    button = makeButton();
    button.scrollIntoView();

    window.scrollTo({ left: 0, top: 120, behavior: 'instant' });
    expect(window.scrollY).toBe(120);
    expect(browser.scrollCalls).toEqual([{ left: 0, top: 120, behavior: 'instant' }]);

    browser.stop();
    expect(window.scrollY).toBe(0);
  });
});
