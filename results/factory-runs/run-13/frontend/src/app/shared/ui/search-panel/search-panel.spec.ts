import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ButtonType } from '@shared/models/button-type.enum';
import { SearchPanelVariant } from '@shared/models/search-panel-variant.enum';
import { Button } from '@shared/ui/button/button';
import { SearchPanel } from './search-panel';

@Component({
  imports: [SearchPanel, Button],
  template: `
    <ht-search-panel [variant]="variant()" (searched)="searches.set(searches() + 1)">
      <span slot="destination">Місто</span>
      <span slot="dates">Дати</span>
      <span slot="guests">Гості</span>
      <span slot="rooms">Номери</span>
      <span slot="category">Категорія</span>
      <ht-button slot="action" [type]="submit" class="w-full lg:w-auto">Знайти</ht-button>
    </ht-search-panel>
  `,
})
class Host {
  readonly variant = signal(SearchPanelVariant.Default);
  readonly searches = signal(0);
  protected readonly submit = ButtonType.Submit;
}

describe('SearchPanel', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const findForm = () => element.querySelector('ht-search-panel > form') as HTMLFormElement;
  const listFields = () => [...findForm().children].filter(child => child.tagName === 'DIV');
  const show = async (variant: SearchPanelVariant) => {
    fixture.componentInstance.variant.set(variant);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it("F-10 AC-1: the default variant draws the template's form: a search role, a card on phones and a row from lg", () => {
    expect(findForm().getAttribute('role')).toBe('search');
    expect(findForm().className).toBe(
      'flex flex-col gap-3 max-lg:bg-canvas max-lg:p-4 max-lg:on-canvas lg:flex-row lg:items-start'
    );
  });

  it('F-10 AC-1: the default variant holds the destination, the dates and the guests in their widths, then the action', () => {
    const fields = listFields();
    expect(fields.map(field => field.textContent?.trim())).toEqual(['Місто', 'Дати', 'Гості']);
    expect(fields.map(field => field.className)).toEqual([
      'min-w-0 lg:flex-[2]',
      'min-w-0 lg:flex-[2]',
      'min-w-0 lg:flex-1',
    ]);
    expect(findForm().lastElementChild?.tagName).toBe('HT-BUTTON');
    expect(findForm().textContent).not.toContain('Номери');
  });

  it('F-10 AC-1: the rooms variant holds the dates, the guests, the rooms and the category, then the action', async () => {
    await show(SearchPanelVariant.Rooms);
    const fields = listFields();
    expect(fields.map(field => field.textContent?.trim())).toEqual([
      'Дати',
      'Гості',
      'Номери',
      'Категорія',
    ]);
    expect(fields.map(field => field.className)).toEqual([
      'min-w-0 lg:flex-[2]',
      'min-w-0 lg:flex-1',
      'min-w-0 lg:flex-1',
      'min-w-0 lg:flex-1',
    ]);
    expect(findForm().lastElementChild?.tagName).toBe('HT-BUTTON');
    expect(findForm().textContent).not.toContain('Місто');
  });

  it('F-10 AC-1: the action keeps the classes the screen gave it', () => {
    const button = findForm().querySelector('button') as HTMLButtonElement;
    expect(button.type).toBe('submit');
    expect(button.classList.contains('w-full')).toBe(true);
    expect(button.classList.contains('lg:w-auto')).toBe(true);
  });

  it('F-10 AC-1: pressing the action submits once and the page is told, with no reload of the page', () => {
    const submit = new Event('submit', { cancelable: true, bubbles: true });
    findForm().dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.searches()).toBe(1);
  });

  it('F-10 AC-1: the host has no box of its own, so the form is its only content', () => {
    const host = element.querySelector('ht-search-panel') as HTMLElement;
    expect(host.classList.contains('contents')).toBe(true);
    expect(host.children).toHaveLength(1);
  });
});
