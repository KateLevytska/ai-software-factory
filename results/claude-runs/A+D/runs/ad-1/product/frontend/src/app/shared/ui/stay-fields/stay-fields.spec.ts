import { describe, it, expect } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { StayRange } from '@shared/models/stay-range.model';
import { StayFields } from './stay-fields';

@Component({
  imports: [StayFields],
  template: `<ht-stay-fields
    [stay]="searchForm.stay"
    [guests]="searchForm.guests"
    [limits]="limits"
  />`,
})
class StayHost {
  protected readonly limits = { minDate: new Date(2027, 2, 1), maxDate: new Date(2028, 2, 1) };
  readonly model = signal<{ stay: StayRange | null; guests: number }>({ stay: null, guests: 2 });
  protected readonly searchForm = form(this.model);
}

describe('StayFields', () => {
  it('shows the stay fields and the guests of the form', async () => {
    await TestBed.configureTestingModule({ imports: [StayHost] }).compileComponents();
    const fixture = TestBed.createComponent(StayHost);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('ht-date-range-field')).not.toBeNull();
    expect(element.querySelector('output')?.textContent).toContain('2 гості');
  });
});
