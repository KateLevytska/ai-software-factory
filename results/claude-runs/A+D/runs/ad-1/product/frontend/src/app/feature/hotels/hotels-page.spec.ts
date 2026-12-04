import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HotelsPage } from './hotels-page';
import { HOTELS_TEXT } from './models/hotels.constants';

describe('HotelsPage', () => {
  let fixture: ComponentFixture<HotelsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HotelsPage] }).compileComponents();
    fixture = TestBed.createComponent(HotelsPage);
    await fixture.whenStable();
  });

  it('shows the page title from the text constants', () => {
    const heading: HTMLElement | null = fixture.nativeElement.querySelector('h1');
    expect(heading?.textContent?.trim()).toBe(HOTELS_TEXT.title);
  });
});
