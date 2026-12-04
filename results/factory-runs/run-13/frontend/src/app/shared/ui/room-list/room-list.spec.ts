import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RoomList } from './room-list';

@Component({
  imports: [RoomList],
  template: `<ht-room-list
    ><li>One</li>
    <li>Two</li></ht-room-list
  >`,
})
class Host {}

describe('RoomList', () => {
  it('F-21 AC-4: is one column of the projected items, the cards one under another', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const list = (fixture.nativeElement as HTMLElement).querySelector('ul') as HTMLElement;
    expect([...list.children].map(item => item.textContent)).toEqual(['One', 'Two']);
    expect(list.classList.contains('flex-col')).toBe(true);
    expect(list.classList.contains('xl:grid-cols-2')).toBe(false);
  });
});
