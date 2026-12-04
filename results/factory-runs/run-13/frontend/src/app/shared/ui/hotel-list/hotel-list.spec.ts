import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HotelList } from './hotel-list';

@Component({
  imports: [HotelList],
  template: `<ht-hotel-list
    ><li>One</li>
    <li>Two</li>
    <li>Three</li></ht-hotel-list
  >`,
})
class Host {}

describe('HotelList', () => {
  it('F-19 AC-1: is one list of the projected items, one column and two from xl', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const list = (fixture.nativeElement as HTMLElement).querySelector('ul') as HTMLElement;
    expect([...list.children].map(item => item.tagName)).toEqual(['LI', 'LI', 'LI']);
    expect(list.classList.contains('grid-cols-1')).toBe(true);
    expect(list.classList.contains('xl:grid-cols-2')).toBe(true);
  });
});
