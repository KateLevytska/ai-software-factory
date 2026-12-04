import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DeskFilter } from './desk-filter';

@Component({
  imports: [DeskFilter],
  template: `
    <ht-desk-filter (searched)="searches.set(searches() + 1)">
      <span slot="dates">Період</span>
      @if (withHotel()) {
        <div slot="hotel" class="hotel">Готель</div>
      }
      <span slot="room">Номер</span>
      <span slot="states">Стан</span>
      <span slot="guest">Гість</span>
      <button slot="action" type="submit">Знайти</button>
    </ht-desk-filter>
  `,
})
class Host {
  readonly searches = signal(0);
  readonly withHotel = signal(false);
}

describe('DeskFilter', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;
  const findForm = () => element.querySelector('ht-desk-filter > form') as HTMLFormElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it("F-29 AC-2: draws the template's search form: a card on phones, a row from lg, the fields in their widths", () => {
    expect(findForm().getAttribute('role')).toBe('search');
    expect(findForm().className).toContain('max-lg:bg-canvas');
    expect(findForm().className).toContain('lg:flex-row');
    const fields = [...findForm().children].filter(child => child.tagName === 'DIV');
    expect(fields.map(field => field.textContent?.trim())).toEqual([
      'Період',
      'Номер',
      'Стан',
      'Гість',
    ]);
    expect(fields.map(field => field.className)).toEqual([
      'min-w-0 lg:flex-2 lg:basis-56',
      'min-w-0 lg:flex-1 lg:basis-40',
      'min-w-0 lg:flex-1 lg:basis-40',
      'min-w-0 lg:flex-2 lg:basis-48',
    ]);
    expect(findForm().lastElementChild?.tagName).toBe('BUTTON');
  });

  it('F-29 AC-2: the hotel field is there only when the screen gives one, between the period and the room', async () => {
    expect(findForm().querySelector('.hotel')).toBeNull();
    fixture.componentInstance.withHotel.set(true);
    await fixture.whenStable();
    const children = [...findForm().children];
    expect(children[1].classList.contains('hotel')).toBe(true);
  });

  it('F-29 AC-2: pressing the action submits once, tells the page and does not reload', () => {
    const submit = new Event('submit', { cancelable: true, bubbles: true });
    findForm().dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.searches()).toBe(1);
  });
});
