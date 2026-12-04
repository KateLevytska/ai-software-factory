import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ListingCard } from './listing-card';

@Component({
  imports: [ListingCard],
  template: `<__prefix__-listing-card
    heading="Forest Lodge"
    photo="/samples/cards/card-1.webp"
    link="/hotels/forest-lodge"
    [linkQuery]="{ checkIn: '2026-12-12', checkOut: '2026-12-15', guests: 2 }"
  >
    <p>Яремче, Україна</p>
    <p cardFooter>від 3 200 / ніч</p>
  </__prefix__-listing-card>`,
})
class Host {}

describe('ListingCard', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it("links its heading to the item's page with the search kept", () => {
    const link = element.querySelector('h3 a');
    expect(link?.textContent).toBe('Forest Lodge');
    expect(link?.getAttribute('href')).toBe(
      '/hotels/forest-lodge?checkIn=2026-12-12&checkOut=2026-12-15&guests=2'
    );
  });

  it('shows the facts and the footer of the item', () => {
    expect(element.textContent).toContain('Яремче, Україна');
    expect(element.querySelector('[cardFooter]')?.textContent).toBe('від 3 200 / ніч');
  });
});
