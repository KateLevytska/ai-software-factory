import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BREADCRUMBS_PARTS, BREADCRUMBS_TEXT } from './breadcrumbs.constants';
import { Breadcrumbs } from './breadcrumbs';

/** The classes of an element, sorted: the library merges them in an order of its own. */
const listClasses = (element: Element): string[] => [...element.classList].sort();
const listTokens = (classes: string): string[] => classes.split(' ').sort();

const STEPS = [{ label: 'Готелі', link: ['/', 'hotels'] }, { label: 'Forest Lodge' }];

describe('Breadcrumbs', () => {
  let fixture: ComponentFixture<Breadcrumbs>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Breadcrumbs],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Breadcrumbs);
    fixture.componentRef.setInput('items', STEPS);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-06 AC-1: is the template’s nav with its name, a list and the classes of the list', () => {
    const nav = element.querySelector('nav') as HTMLElement;
    expect(nav.getAttribute('aria-label')).toBe(BREADCRUMBS_TEXT.navigation);
    const list = nav.querySelector('ol') as HTMLElement;
    expect(listClasses(list)).toEqual(listTokens(BREADCRUMBS_PARTS.list));
    expect(element.classList.contains('contents')).toBe(true);
  });

  it('F-06 AC-1: draws the first step as a link with the template’s classes and the last as the page itself', () => {
    const [first, separator, last] = Array.from(element.querySelectorAll('ol > li'));
    const link = first.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/hotels');
    expect(link.textContent?.trim()).toBe('Готелі');
    expect(listClasses(link)).toEqual(listTokens(BREADCRUMBS_PARTS.itemLink));
    expect(listClasses(first)).toEqual(listTokens(BREADCRUMBS_PARTS.item));
    expect(first.hasAttribute('aria-current')).toBe(false);

    expect(last.textContent?.trim()).toBe('Forest Lodge');
    expect(last.querySelector('a')).toBeNull();
    expect(last.getAttribute('aria-current')).toBe('page');
    expect(listClasses(last)).toEqual(listTokens(BREADCRUMBS_PARTS.itemCurrent));
    expect(separator).toBeDefined();
  });

  it('F-06 AC-1: separates the steps with the chevron icon, hidden from assistive technology', () => {
    const separators = element.querySelectorAll('ol > li[aria-hidden="true"]');
    expect(separators).toHaveLength(1);
    expect(listClasses(separators[0])).toEqual(listTokens(BREADCRUMBS_PARTS.separator));
    expect(separators[0].querySelector('ht-icon use')?.getAttribute('href')).toBe(
      '/brand/icons/chevron-right.svg#icon'
    );
  });

  it('F-06 AC-1: follows its steps: a third step makes the second a link and the third the page', async () => {
    fixture.componentRef.setInput('items', [
      ...STEPS.slice(0, 1),
      { label: 'Номери', link: ['/', 'rooms'] },
      { label: 'Люкс' },
    ]);
    await fixture.whenStable();
    const steps = Array.from(element.querySelectorAll('ol > li:not([aria-hidden])'));
    expect(steps.map(step => step.querySelector('a') !== null)).toEqual([true, true, false]);
    expect(steps.map(step => step.getAttribute('aria-current'))).toEqual([null, null, 'page']);
  });
});
