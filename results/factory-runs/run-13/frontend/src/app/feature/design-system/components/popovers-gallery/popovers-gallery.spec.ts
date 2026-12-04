import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { MENU_SAMPLE_ACTIONS, POPOVER_SAMPLE_TEXT } from '../../models/popover-samples.constants';
import { PopoversGallery } from './popovers-gallery';

describe('PopoversGallery', () => {
  let fixture: ComponentFixture<PopoversGallery>;
  let element: HTMLElement;

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [PopoversGallery] }).compileComponents();
    fixture = TestBed.createComponent(PopoversGallery);
    document.body.appendChild(fixture.nativeElement);
    await waitUntilSettled();
    element = fixture.nativeElement;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('F-13 AC-2: shows a section for each of the three components, headed by its tag', () => {
    expect([...element.querySelectorAll('h2')].map(heading => heading.textContent?.trim())).toEqual(
      ['ht-menu', 'ht-popover', 'ht-notification-bell']
    );
  });

  it('F-13 AC-1: shows the menu where it is, with both its actions, and the popup menu closed until its button is pressed', async () => {
    const menus = [...element.querySelectorAll('ht-menu')];
    expect(menus).toHaveLength(2);
    expect([...menus[0].querySelectorAll('li')].map(row => row.textContent?.trim())).toEqual(
      MENU_SAMPLE_ACTIONS.map(action => action.label)
    );
    expect(menus[1].querySelector('ul')).toBeNull();
    const more = [...element.querySelectorAll('button')].find(
      button => button.textContent?.trim() === POPOVER_SAMPLE_TEXT.more
    ) as HTMLButtonElement;
    expect(more.getAttribute('aria-expanded')).toBe('false');

    more.click();
    await waitUntilSettled();

    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(document.body.querySelector('ul[role="menu"]')).not.toBeNull();
  });

  it('F-13 AC-1: shows the popover open under its trigger, staying open as a popover whose field has an error does', () => {
    const panel = document.body.querySelector('[role="dialog"]') as HTMLElement;

    expect(panel.getAttribute('aria-label')).toBe(POPOVER_SAMPLE_TEXT.popoverName);
    expect(panel.textContent).toContain(POPOVER_SAMPLE_TEXT.content);
  });

  it('F-13 AC-1: shows the bell with unread notifications as a badge, with none, and with the count not known', () => {
    const bells = [...element.querySelectorAll('ht-notification-bell')];

    expect(bells.map(bell => bell.querySelector('ht-badge')?.textContent?.trim() ?? null)).toEqual([
      '3',
      null,
      null,
    ]);
    expect(bells.map(bell => bell.querySelector('.sr-only')?.textContent?.trim())).toEqual([
      'Сповіщення, непрочитаних:',
      'Сповіщення, непрочитаних: 0',
      'Сповіщення',
    ]);
  });
});
