import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ROOMS_SECTION_TEXT } from './rooms-section.constants';
import { RoomsSection } from './rooms-section';

@Component({
  imports: [RoomsSection],
  template: `<ht-rooms-section>
    <form slot="search">search</form>
    <p>found</p>
  </ht-rooms-section>`,
})
class Host {}

describe('RoomsSection', () => {
  it('F-21 AC-3: is the heading, then the search, then what it found', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const section = (fixture.nativeElement as HTMLElement).querySelector('section') as HTMLElement;
    expect([...section.children].map(child => child.tagName)).toEqual(['H2', 'FORM', 'P']);
    expect(section.querySelector('h2')?.textContent).toBe(ROOMS_SECTION_TEXT.title);
  });
});
