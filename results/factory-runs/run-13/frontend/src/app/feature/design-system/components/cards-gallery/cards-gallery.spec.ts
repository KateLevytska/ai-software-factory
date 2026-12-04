import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { CARD_SAMPLE_TEXT } from '../../models/card-samples.constants';
import { CardsGallery } from './cards-gallery';

describe('CardsGallery', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CardsGallery] }).compileComponents();
    const fixture = TestBed.createComponent(CardsGallery);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-08 AC-1: shows a section for each of the three components, headed by its tag', () => {
    expect([...element.querySelectorAll('h2')].map(heading => heading.textContent?.trim())).toEqual(
      ['ht-card', 'ht-score', 'ht-amenity-list']
    );
  });

  it('F-08 AC-1: shows the card on the canvas and on glass over a photo, the content in each', () => {
    const sections = [...element.querySelectorAll('ht-card section')];
    expect(sections).toHaveLength(2);
    expect(sections.map(section => section.classList.contains('glass-card'))).toEqual([
      false,
      true,
    ]);
    expect(
      sections.every(section => section.textContent?.includes(CARD_SAMPLE_TEXT.cardContent))
    ).toBe(true);
    expect(element.querySelectorAll('ht-photo-backdrop')).toHaveLength(1);
  });

  it('F-08 AC-1: shows the score in full and compact', () => {
    const scores = [...element.querySelectorAll('ht-score')];
    expect(scores.map(score => score.querySelector('ht-icon') !== null)).toEqual([false, true]);
    expect(scores[0].textContent).toContain(CARD_SAMPLE_TEXT.scoreWord);
    expect(scores[1].textContent).not.toContain(CARD_SAMPLE_TEXT.scoreWord);
  });

  it('F-08 AC-1: shows the amenity list as two amenities, as tiles of every amenity and as a room’s features', () => {
    const lists = [...element.querySelectorAll('ht-amenity-list ul')];
    expect(lists.map(list => list.querySelectorAll('li').length)).toEqual([2, 9, 13]);
    expect(lists[1].classList.contains('grid')).toBe(true);
  });
});
