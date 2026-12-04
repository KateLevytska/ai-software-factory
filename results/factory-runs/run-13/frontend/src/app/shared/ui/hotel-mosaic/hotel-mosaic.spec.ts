import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HotelMosaic } from './hotel-mosaic';

@Component({
  imports: [HotelMosaic],
  template: `<ht-hotel-mosaic
    ><li>One</li>
    <li>Two</li></ht-hotel-mosaic
  >`,
})
class Host {}

describe('HotelMosaic', () => {
  it('F-20 AC-1: is one list of the projected items on the template’s 12-column grid, two columns from sm', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const list = element.querySelector('ul') as HTMLElement;
    expect([...list.children].map(item => item.textContent)).toEqual(['One', 'Two']);
    for (const name of ['grid', 'gap-4', 'sm:grid-cols-2', 'lg:grid-cols-12']) {
      expect(list.classList.contains(name)).toBe(true);
    }
    expect(list.className).toContain('lg:[&>li:nth-child(4n+2)]:col-span-7');
    expect(list.className).toContain('lg:[&>li:nth-child(4n)]:col-span-5');
  });

  it('F-20 AC-1: has no box of its own, so the list is the root', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const host = (fixture.nativeElement as HTMLElement).querySelector('ht-hotel-mosaic');
    expect(host?.classList.contains('contents')).toBe(true);
    expect(host?.children).toHaveLength(1);
  });
});
