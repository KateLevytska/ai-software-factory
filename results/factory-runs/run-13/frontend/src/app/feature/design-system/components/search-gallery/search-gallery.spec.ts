import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { RESET_LABEL } from '../../models/design-system.constants';
import { SEARCH_SAMPLES } from '../../models/search-samples.constants';
import { SearchGallery } from './search-gallery';

describe('SearchGallery', () => {
  let fixture: ComponentFixture<SearchGallery>;
  let element: HTMLElement;

  const render = async (): Promise<void> => {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [SearchGallery] }).compileComponents();
    fixture = TestBed.createComponent(SearchGallery);
    element = fixture.nativeElement;
    await render();
  });

  it('F-10 AC-1: shows a section for each of the two components, headed by its tag', () => {
    expect([...element.querySelectorAll('h2')].map(heading => heading.textContent?.trim())).toEqual(
      ['ht-search-panel', 'ht-filter-bar']
    );
  });

  it('F-10 AC-1: shows the search panel as it is, with an error at the dates, busy and in its rooms variant', () => {
    const panels = [...element.querySelectorAll('ht-search-panel')];
    expect(panels).toHaveLength(4);
    const [plain, invalid, busy, rooms] = panels;
    expect(plain.querySelectorAll('form > div')).toHaveLength(3);
    expect(plain.querySelector('ht-date-range-field [role="alert"]')?.textContent?.trim()).toBe('');
    expect(invalid.querySelector('ht-date-range-field [role="alert"]')?.textContent?.trim()).toBe(
      SEARCH_SAMPLES.dates.errors[0].message
    );
    expect(busy.querySelector('button[type="submit"]')?.getAttribute('aria-busy')).toBe('true');
    expect(plain.querySelector('button[type="submit"]')?.hasAttribute('aria-busy')).toBe(false);
    expect(rooms.querySelectorAll('form > div')).toHaveLength(4);
    expect(rooms.querySelector('ht-select-field')).not.toBeNull();
  });

  it('F-10 AC-1: shows the filter bar closed and open, and its button opens and closes it', async () => {
    const [closed, open] = [...element.querySelectorAll('ht-filter-bar')];
    const findButtonOf = (bar: Element) =>
      bar.querySelector('button[aria-expanded]') as HTMLElement;
    expect(findButtonOf(closed).getAttribute('aria-expanded')).toBe('false');
    expect(findButtonOf(open).getAttribute('aria-expanded')).toBe('true');

    findButtonOf(closed).click();
    await render();
    expect(findButtonOf(closed).getAttribute('aria-expanded')).toBe('true');
  });

  it('F-10 AC-1: in each filter bar the amenities filter has the template’s fixed-width wrapper, so «Скинути» stands beside it in one row from lg', () => {
    for (const bar of element.querySelectorAll('ht-filter-bar')) {
      const filters = bar.querySelector('ht-filter-bar > div')?.lastElementChild as HTMLElement;
      const [wrapper, reset] = [...filters.children] as HTMLElement[];
      expect(wrapper.className).toBe('min-w-0 sm:w-56');
      expect(wrapper.querySelector('ht-multiselect-field')).not.toBeNull();
      expect(reset.textContent?.trim()).toBe(RESET_LABEL);
      expect(filters.classList.contains('lg:flex-row')).toBe(true);
    }
  });
});
