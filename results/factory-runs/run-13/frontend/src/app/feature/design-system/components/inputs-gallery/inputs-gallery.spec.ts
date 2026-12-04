import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import { InputsGallery } from './inputs-gallery';

describe('InputsGallery', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InputsGallery],
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    const fixture = TestBed.createComponent(InputsGallery);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-05 AC-1: shows a section for each of the four components, headed by its tag', () => {
    const headings = [...element.querySelectorAll('h2')].map(heading =>
      heading.textContent?.trim()
    );
    expect(headings).toEqual([
      'ht-stepper-field',
      'ht-number-field',
      'ht-code-field',
      'ht-rating-field',
    ]);
  });

  it('F-05 AC-1: shows the stepper at its minimum, at its maximum and disabled, the fields in each state and the three ratings', () => {
    expect(element.querySelectorAll('ht-stepper-field')).toHaveLength(5);
    expect(
      element.querySelectorAll('ht-stepper-field button:disabled').length
    ).toBeGreaterThanOrEqual(4);
    expect(element.querySelectorAll('ht-number-field')).toHaveLength(5);
    expect(element.querySelectorAll('ht-code-field')).toHaveLength(5);
    expect(element.querySelectorAll('ht-rating-field')).toHaveLength(3);
  });

  it('F-05 AC-2: the stepper samples show their value with its noun', () => {
    const texts = [...element.querySelectorAll('ht-stepper-field output')].map(output =>
      output.textContent?.replaceAll(NO_BREAK_SPACE, ' ')
    );
    expect(texts.slice(0, 3)).toEqual(['2 гості', '1 гість', '15 гостей']);
  });
});
