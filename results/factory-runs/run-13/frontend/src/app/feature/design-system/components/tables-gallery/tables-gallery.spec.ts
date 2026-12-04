import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { TablesGallery } from './tables-gallery';

describe('TablesGallery', () => {
  let fixture: ComponentFixture<TablesGallery>;
  let element: HTMLElement;

  const render = async (): Promise<void> => {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [TablesGallery] }).compileComponents();
    fixture = TestBed.createComponent(TablesGallery);
    element = fixture.nativeElement;
    await render();
  });

  it('F-09 AC-1: shows a section for each of the three components, headed by its tag', () => {
    expect([...element.querySelectorAll('h2')].map(heading => heading.textContent?.trim())).toEqual(
      ['ht-tabs', 'ht-pager', 'ht-data-table']
    );
  });

  it('F-09 AC-1: shows the tabs of the customer with each tab chosen and of the staff with both', () => {
    const lists = [...element.querySelectorAll('[role="tablist"]')];
    expect(lists.map(list => list.getAttribute('aria-label'))).toEqual([
      'Розділи',
      'Мої бронювання',
      'Мої бронювання',
      'Розділи співробітників',
      'Розділи співробітників',
    ]);
    const chosen = lists.map(list =>
      list.querySelector('[aria-selected="true"]')?.textContent?.trim()
    );
    expect(chosen).toEqual(['Майбутні', 'Минулі', 'Скасовані', 'Співробітники', 'Архів']);
  });

  it('F-09 AC-2: a sample of the tabs follows the keyboard', async () => {
    const list = element.querySelector('[role="tablist"]')!;
    list
      .querySelector('[aria-selected="true"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await render();
    expect(list.querySelector('[aria-selected="true"]')?.textContent?.trim()).toBe('Минулі');
  });

  it('F-09 AC-1: shows the pager on its first page, its last page and over many pages', () => {
    const pagers = [...element.querySelectorAll('ht-pager')];
    expect(pagers).toHaveLength(6);
    const samples = pagers.slice(0, 3);
    expect(
      samples.map(pager => pager.querySelector('[aria-current="page"]')?.textContent?.trim())
    ).toEqual(['1', '3', '6']);
    expect(samples.map(pager => pager.querySelectorAll('button').length)).toEqual([5, 5, 7]);
  });

  it('F-09 AC-1: shows the table in its four looks: nothing chosen, rows chosen, archive and loading', () => {
    const tables = [...element.querySelectorAll('ht-data-table')];
    expect(tables).toHaveLength(4);
    const [plain, chosen, archive, loading] = tables;
    expect(plain.querySelectorAll('tbody tr')).toHaveLength(4);
    expect(plain.querySelectorAll('tr[aria-selected="true"]')).toHaveLength(0);
    expect(chosen.querySelectorAll('tr[aria-selected="true"]')).toHaveLength(2);
    expect(archive.querySelector('input[type="checkbox"]')).toBeNull();
    expect(archive.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(loading.querySelector('[role="status"]')?.getAttribute('aria-busy')).toBe('true');
  });

  it("F-09 AC-1: draws the cells of the staff table with the template's td classes and no extra element", () => {
    const row = element.querySelector('ht-data-table tbody tr:nth-child(4)')!;
    const cells = [...row.querySelectorAll('td')];
    // The invited person: no name yet and never signed in are secondary, the badge has no colour of its own.
    expect(cells.map(cell => cell.className)).toEqual([
      'px-4 py-1',
      'px-4 py-2 text-text-secondary',
      'px-4 py-2 text-text',
      'px-4 py-2 text-text',
      'px-4 py-2 text-text',
      'px-4 py-2 text-text-secondary',
      'px-4 py-2',
      'px-4 py-2 text-text-secondary',
    ]);
    expect(cells[1].textContent?.trim()).toBe('Ще не вказано');
    expect(cells[7].textContent?.trim()).toBe('—');
    expect(cells[5].children).toHaveLength(0);
    expect(cells[7].children).toHaveLength(0);
  });

  it('F-09 AC-1: shows the status of each person as a badge', () => {
    const badges = [
      ...element.querySelectorAll('ht-data-table:first-of-type ht-badge, ht-badge'),
    ].map(badge => badge.textContent?.trim());
    expect(badges).toContain('Активний');
    expect(badges).toContain('Заблокований');
    expect(badges).toContain('Запрошений');
  });
});
