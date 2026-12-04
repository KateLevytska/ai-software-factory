import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReportForm } from './report-form';

@Component({
  imports: [ReportForm],
  template: `
    <ht-report-form (submitted)="count = count + 1">
      <input slot="type" aria-label="type" />
      <input slot="hotel" aria-label="hotel" />
      <input slot="period" aria-label="period" />
      <button slot="action" type="submit">Побудувати</button>
    </ht-report-form>
  `,
})
class Host {
  count = 0;
}

describe('ReportForm', () => {
  it('F-37 AC-1: puts each field in its place and emits once when the form is submitted', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const names = Array.from(element.querySelectorAll('form input')).map(input =>
      input.getAttribute('aria-label')
    );
    expect(names).toEqual(['type', 'hotel', 'period']);
    element.querySelector('button')?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.count).toBe(1);
  });

  it('F-37 AC-1: the form card is a panel-host, so a calendar open in it rises over the sections after it', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();

    const form = (fixture.nativeElement as HTMLElement).querySelector('form');

    expect(form?.classList.contains('panel-host')).toBe(true);
    expect(form?.classList.contains('glass-card')).toBe(true);
  });
});
