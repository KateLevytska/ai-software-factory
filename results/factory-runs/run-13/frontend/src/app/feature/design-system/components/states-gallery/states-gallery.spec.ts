import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRELOADER_CONFIG } from '@shared/config/preloader.config';
import { PRELOADER_TEXT } from '@shared/models/preloader.constants';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { StatesGallery } from './states-gallery';

describe('StatesGallery', () => {
  let fixture: ComponentFixture<StatesGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    vi.useFakeTimers();
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [StatesGallery] }).compileComponents();
    fixture = TestBed.createComponent(StatesGallery);
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

  it('F-10 AC-1: shows a section for each of the four components, headed by its tag', () => {
    expect(
      [...element.querySelectorAll('h2[id^="gallery-section-"]')].map(heading =>
        heading.textContent?.trim()
      )
    ).toEqual(['ht-empty-state', 'ht-error-state', 'ht-preloader', 'ht-skeleton-card']);
  });

  it('F-10 AC-1: shows the empty state without and with its action, and the error state with its retry', () => {
    const empties = [...element.querySelectorAll('ht-empty-state')];
    expect(empties).toHaveLength(2);
    expect(empties.map(empty => empty.querySelectorAll('button').length)).toEqual([0, 1]);
    const error = element.querySelector('ht-error-state') as HTMLElement;
    expect(error.querySelector('section')?.getAttribute('role')).toBe('alert');
    expect(error.querySelector('button')?.textContent?.trim()).toBe('Повторити');
  });

  it('F-10 AC-1: shows a placeholder of each of the five variants', () => {
    expect(element.querySelectorAll('ht-skeleton-card')).toHaveLength(
      Object.values(SkeletonCardVariant).length
    );
  });

  it('F-10 AC-2: shows the preloader only once its delay has passed, with its hidden label', () => {
    expect(element.querySelector('ht-preloader [role="status"]')).toBeNull();

    vi.advanceTimersByTime(PRELOADER_CONFIG.showDelayMs);
    fixture.detectChanges();
    const status = element.querySelector('ht-preloader [role="status"]');
    expect(status?.querySelector('.sr-only')?.textContent).toBe(PRELOADER_TEXT.label);
  });
});
