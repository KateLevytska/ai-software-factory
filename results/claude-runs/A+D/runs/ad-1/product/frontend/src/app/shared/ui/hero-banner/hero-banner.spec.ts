import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeroBanner } from './hero-banner';
import { HERO_BANNER_CONFIG } from './hero-banner.config';

describe('HeroBanner', () => {
  let fixture: ComponentFixture<HeroBanner>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HeroBanner] }).compileComponents();
    fixture = TestBed.createComponent(HeroBanner);
    fixture.componentRef.setInput('heading', 'Your stay');
    fixture.componentRef.setInput('lead', 'Hotels with free rooms for your dates.');
    await fixture.whenStable();
  });

  it('gives screen readers the heading as one text', () => {
    const heading: HTMLElement = fixture.nativeElement.querySelector('h1');
    expect(heading.querySelector('.sr-only')?.textContent?.trim()).toBe('Your stay');
    expect(heading.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('lets the letters rise one after another', () => {
    const letters: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.animate-rise-in')
    );
    expect(letters.map(letter => letter.textContent)).toEqual([
      'Y',
      'o',
      'u',
      'r',
      's',
      't',
      'a',
      'y',
    ]);
    expect(letters[1]?.style.animationDelay).toBe(
      `${HERO_BANNER_CONFIG.headingStartMs + HERO_BANNER_CONFIG.letterStepMs}ms`
    );
  });

  it('shows the lead after the heading', () => {
    const lead: HTMLElement = fixture.nativeElement.querySelector('p');
    expect(lead.textContent?.trim()).toBe('Hotels with free rooms for your dates.');
    expect(lead.style.animationDelay).toBe(`${HERO_BANNER_CONFIG.leadDelayMs}ms`);
  });

  it('shows the brand photo as a decorative image and drops it when it does not load', async () => {
    const photo: HTMLImageElement = fixture.nativeElement.querySelector('img[fill]');
    expect(photo.getAttribute('src')).toBe(HERO_BANNER_CONFIG.photoSrc);
    expect(photo.getAttribute('alt')).toBe('');
    photo.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img[fill]')).toBeNull();
  });
});
