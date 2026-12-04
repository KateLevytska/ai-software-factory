import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { DESK_SAMPLES } from '../../models/desk-samples.constants';
import { DeskGallery } from './desk-gallery';

describe('DeskGallery', () => {
  let fixture: ComponentFixture<DeskGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [DeskGallery] }).compileComponents();
    fixture = TestBed.createComponent(DeskGallery);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-29 AC-1: shows a section for each of the three components, headed by its tag', () => {
    expect(
      [...element.querySelectorAll('h2[id^="gallery-section-"]')].map(heading =>
        heading.textContent?.trim()
      )
    ).toEqual(['ht-page-head', 'ht-desk-filter', 'ht-booking-grid']);
  });

  it('F-29 AC-2: shows the filter without the hotel field and with it, between the period and the room', () => {
    const filters = [...element.querySelectorAll('ht-desk-filter form')];
    expect(filters).toHaveLength(2);
    expect(filters.map(form => form.querySelectorAll('ht-select-field').length)).toEqual([1, 2]);
    expect(filters[1].children[1].querySelector('ht-select-field')).not.toBeNull();
  });

  it("F-29 AC-6: shows the grid with each of its sample cards, and the page head's title and lead", () => {
    expect(element.querySelectorAll('ht-booking-grid li')).toHaveLength(
      DESK_SAMPLES.gridCards.length
    );
    expect(element.querySelector('ht-page-head h2')?.textContent).toBe(DESK_SAMPLES.heading);
    expect(element.querySelector('ht-page-head p')?.textContent?.trim()).toBe(DESK_SAMPLES.lead);
  });
});
