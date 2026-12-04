import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { readFieldLabels } from '@core/theme/read-field-labels.util';
import { SearchField } from './search-field';

@Component({
  imports: [SearchField],
  template: `<__prefix__-search-field label="Місто або назва готелю" fieldId="destination">
    <svg fieldIcon aria-hidden="true"></svg>
    <input id="destination" />
  </__prefix__-search-field>`,
})
class Host {}

describe('SearchField', () => {
  it('labels its control and keeps its icon decorative', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('label')?.getAttribute('for')).toBe('destination');
    expect(element.querySelector('label')?.textContent).toBe('Місто або назва готелю');
    expect(element.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it("shows the label or keeps it for screen readers, as the product chose", async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const label = (fixture.nativeElement as HTMLElement).querySelector('label');
    expect(label?.classList.contains('sr-only')).toBe(readFieldLabels() === FieldLabels.Hidden);
  });

  it('frames the control at the height of every control', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('label + span')?.className).toContain('h-control');
  });
});
