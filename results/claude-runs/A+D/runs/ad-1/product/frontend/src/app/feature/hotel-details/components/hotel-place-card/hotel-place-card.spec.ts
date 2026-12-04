import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';
import { HotelPlaceCard } from './hotel-place-card';

describe('HotelPlaceCard', () => {
  it('F-06 AC-1: names the score when there is one and opens the pasted map link @BKG-RES-001', async () => {
    await TestBed.configureTestingModule({ imports: [HotelPlaceCard] }).compileComponents();
    const fixture = TestBed.createComponent(HotelPlaceCard);
    fixture.componentRef.setInput('mapLink', 'https://www.google.com/maps/@50.45,30.52,15z');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('h2')?.textContent).toBe(HOTEL_DETAILS_TEXT.location);
    expect(element.querySelector('a')?.getAttribute('target')).toBe('_blank');
    fixture.componentRef.setInput('score', 4.5);
    await fixture.whenStable();
    expect(element.querySelector('h2')?.textContent).toBe(HOTEL_DETAILS_TEXT.score);
  });
});
