import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FilterBar } from './filter-bar';

@Component({
  imports: [FilterBar],
  template: `
    <ht-filter-bar [(open)]="open">
      <button type="button">Ціна за ніч</button>
      <button type="button">Скинути</button>
    </ht-filter-bar>
  `,
})
class Host {
  readonly open = signal(false);
}

describe('FilterBar', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const findToggle = () => element.querySelector('ht-filter-bar button') as HTMLButtonElement;
  const findFilters = () =>
    element.querySelector('ht-filter-bar > div')?.lastElementChild as HTMLElement;
  const listClasses = (node: Element): string[] => [...node.classList].sort();
  const sortClasses = (classes: string): string[] => classes.split(' ').sort();
  const waitUntilStable = async () => {
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await waitUntilStable();
  });

  it('F-10 AC-1: draws the closed template: a «Фільтри» button for phones and the filters hidden below lg, in a row from lg', () => {
    const root = element.querySelector('ht-filter-bar > div') as HTMLElement;
    expect(root.className).toBe('flex flex-col gap-3');
    expect(findToggle().textContent?.trim()).toBe('Фільтри');
    expect(listClasses(findToggle())).toEqual(expect.arrayContaining(['self-start', 'lg:hidden']));
    expect(findToggle().getAttribute('aria-expanded')).toBe('false');
    expect(findToggle().querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/filter.svg#icon'
    );
    expect(listClasses(findFilters())).toEqual(
      sortClasses('hidden flex-col gap-3 lg:flex lg:flex-row lg:flex-wrap lg:items-start')
    );
    expect(findFilters().textContent).toContain('Ціна за ніч');
    expect(findFilters().textContent).toContain('Скинути');
  });

  it('F-10 AC-1: pressing «Фільтри» opens the filters under it (the open template), pressing again closes them', async () => {
    findToggle().click();
    await waitUntilStable();
    expect(fixture.componentInstance.open()).toBe(true);
    expect(findToggle().getAttribute('aria-expanded')).toBe('true');
    expect(listClasses(findFilters())).toEqual(
      sortClasses('flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start')
    );

    findToggle().click();
    await waitUntilStable();
    expect(fixture.componentInstance.open()).toBe(false);
    expect(findFilters().classList.contains('hidden')).toBe(true);
  });

  it('F-10 AC-1: shows the filters open when told so', async () => {
    fixture.componentInstance.open.set(true);
    await waitUntilStable();
    expect(findToggle().getAttribute('aria-expanded')).toBe('true');
    expect(findFilters().classList.contains('hidden')).toBe(false);
  });

  it('F-10 AC-1: the host has no box of its own, so the template’s div is its only content', () => {
    const host = element.querySelector('ht-filter-bar') as HTMLElement;
    expect(host.classList.contains('contents')).toBe(true);
    expect(host.children).toHaveLength(1);
  });
});
