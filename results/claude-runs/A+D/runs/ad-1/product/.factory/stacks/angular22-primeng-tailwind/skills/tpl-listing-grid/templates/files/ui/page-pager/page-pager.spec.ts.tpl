import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PagePager } from './page-pager';
import { PagerTexts } from '../../models/pager-texts.model';

const TEXTS: PagerTexts = {
  label: 'Сторінки',
  previous: 'Попередня сторінка',
  next: 'Наступна сторінка',
  page: number => `Сторінка ${number}`,
};

@Component({
  imports: [PagePager],
  template: `<__prefix__-page-pager [(page)]="page" [pageCount]="pageCount()" [texts]="texts" />`,
})
class Host {
  readonly page = signal(0);
  readonly pageCount = signal(3);
  readonly texts = TEXTS;
}

describe('PagePager', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;
  const findButton = (label: string) => element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('marks the current page and disables previous on the first one', () => {
    expect(findButton('Сторінка 1')?.getAttribute('aria-current')).toBe('page');
    expect(findButton('Попередня сторінка')?.disabled).toBe(true);
  });

  it('shows the current page number in the accent and never on the canvas as well (run-6)', async () => {
    findButton('Сторінка 2')?.click();
    await fixture.whenStable();
    const current = findButton('Сторінка 2');
    const other = findButton('Сторінка 1');
    expect(current?.textContent?.trim()).toBe('2');
    expect(current?.classList).toContain('bg-primary');
    expect(current?.classList).toContain('text-text-inverse');
    expect(current?.classList).not.toContain('bg-canvas');
    expect(current?.classList).not.toContain('text-text');
    expect(other?.classList).toContain('bg-canvas');
    expect(other?.classList).not.toContain('bg-primary');
  });

  it('moves to a chosen page and to the next one', async () => {
    findButton('Сторінка 2')?.click();
    await fixture.whenStable();
    findButton('Наступна сторінка')?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.page()).toBe(2);
    expect(findButton('Наступна сторінка')?.disabled).toBe(true);
  });

  it('is hidden while there is one page', async () => {
    fixture.componentInstance.pageCount.set(1);
    await fixture.whenStable();
    expect(element.querySelector('nav')).toBeNull();
  });
});
