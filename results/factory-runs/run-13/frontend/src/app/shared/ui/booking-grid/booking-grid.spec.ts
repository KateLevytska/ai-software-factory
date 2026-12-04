import { describe, it, expect } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BookingGrid } from './booking-grid';

@Component({
  imports: [BookingGrid],
  template: `<ht-booking-grid [busy]="busy()"
    ><li>One</li>
    <li>Two</li>
    <li>Three</li></ht-booking-grid
  >`,
})
class Host {
  readonly busy = signal(false);
}

describe('BookingGrid', () => {
  it('F-29 AC-6: is one list of the projected cards: one column, two from md, three from xl', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const list = element.querySelector('ul') as HTMLElement;
    expect([...list.children].map(item => item.tagName)).toEqual(['LI', 'LI', 'LI']);
    expect(list.className).toBe(
      'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 [&>li]:min-w-0'
    );
    expect(element.querySelector('ht-booking-grid')?.classList.contains('contents')).toBe(true);
  });

  it('F-29 AC-4: says aria-busy while the cards load, and nothing otherwise', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const list = (fixture.nativeElement as HTMLElement).querySelector('ul') as HTMLElement;
    expect(list.hasAttribute('aria-busy')).toBe(false);
    fixture.componentInstance.busy.set(true);
    await fixture.whenStable();
    expect(list.getAttribute('aria-busy')).toBe('true');
  });
});
