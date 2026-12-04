import { Component, signal } from '@angular/core';
import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PAGER_CONFIG } from './pager.config';
import { PAGER_TEXT } from './pager.constants';
import { Pager } from './pager';

@Component({
  imports: [Pager],
  template: `<ht-pager [(page)]="page" [pageCount]="pageCount()" />`,
})
class Host {
  readonly page = signal(1);
  readonly pageCount = signal(3);
}

describe('Pager', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const listPageButtons = (): HTMLButtonElement[] => [
    ...element.querySelectorAll<HTMLButtonElement>('button:not([aria-label$="сторінка"])'),
  ];
  const findByName = (name: string): HTMLButtonElement =>
    element.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-09 AC-1: draws a named nav with previous, a button for each page and next', () => {
    expect(element.querySelector('nav')?.getAttribute('aria-label')).toBe(PAGER_TEXT.navigation);
    expect(listPageButtons().map(button => button.textContent?.trim())).toEqual(['1', '2', '3']);
    expect(listPageButtons().map(button => button.getAttribute('aria-label'))).toEqual([
      PAGER_TEXT.page(1),
      PAGER_TEXT.page(2),
      PAGER_TEXT.page(3),
    ]);
  });

  it('F-09 AC-2: announces the current page and fills only it', () => {
    expect(listPageButtons().map(button => button.getAttribute('aria-current'))).toEqual([
      'page',
      null,
      null,
    ]);
    expect(listPageButtons().map(button => button.classList.contains('font-semibold'))).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('F-09 AC-1: disables previous on the first page and next on the last', async () => {
    expect(findByName(PAGER_TEXT.previous).disabled).toBe(true);
    expect(findByName(PAGER_TEXT.next).disabled).toBe(false);
    fixture.componentInstance.page.set(3);
    await fixture.whenStable();
    expect(findByName(PAGER_TEXT.previous).disabled).toBe(false);
    expect(findByName(PAGER_TEXT.next).disabled).toBe(true);
  });

  it('F-09 AC-2: goes to a page, to the next and to the previous by clicks (the keyboard presses the same buttons)', async () => {
    listPageButtons()[2].click();
    await fixture.whenStable();
    expect(fixture.componentInstance.page()).toBe(3);
    findByName(PAGER_TEXT.previous).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.page()).toBe(2);
    findByName(PAGER_TEXT.next).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.page()).toBe(3);
    expect(listPageButtons()[2].getAttribute('aria-current')).toBe('page');
  });

  it('F-09 AC-1: shows only a window of the pages round the current one when there are many', async () => {
    fixture.componentInstance.pageCount.set(20);
    fixture.componentInstance.page.set(10);
    await fixture.whenStable();
    const numbers = listPageButtons().map(button => Number(button.textContent));
    expect(numbers).toHaveLength(PAGER_CONFIG.visiblePages);
    expect(numbers).toContain(10);
  });

  it('F-44 AC-1: draws no controls when everything fits on one page, and draws them from two pages', async () => {
    fixture.componentInstance.pageCount.set(1);
    await fixture.whenStable();
    expect(element.querySelector('nav')).toBeNull();
    expect(element.querySelectorAll('button')).toHaveLength(0);
    fixture.componentInstance.pageCount.set(2);
    await fixture.whenStable();
    expect(element.querySelector('nav')).not.toBeNull();
    expect(listPageButtons()).toHaveLength(2);
  });
});
