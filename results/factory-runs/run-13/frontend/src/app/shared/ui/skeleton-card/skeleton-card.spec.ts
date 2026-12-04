import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { SkeletonCard } from './skeleton-card';

/** The root classes and the number of pulsing blocks of each variant's template. */
const TEMPLATES: Record<SkeletonCardVariant, { root: string; blocks: number }> = {
  [SkeletonCardVariant.Default]: {
    root: 'flex h-full flex-col overflow-hidden glass-card on-glass sm:flex-row',
    blocks: 5,
  },
  [SkeletonCardVariant.Room]: {
    root: 'grid overflow-hidden glass-card on-glass sm:grid-cols-[15rem_1fr_auto]',
    blocks: 7,
  },
  [SkeletonCardVariant.Photo]: {
    root: 'flex h-full min-h-72 w-full flex-col justify-end gap-3 border border-border bg-canvas p-4 on-canvas',
    blocks: 3,
  },
  [SkeletonCardVariant.Desk]: {
    root: 'flex h-full flex-col gap-3 glass-card p-4 on-glass',
    blocks: 6,
  },
  [SkeletonCardVariant.Row]: {
    root: 'flex flex-col gap-4 glass-card p-4 on-glass sm:flex-row sm:items-center',
    blocks: 5,
  },
};

describe('SkeletonCard', () => {
  let fixture: ComponentFixture<SkeletonCard>;
  let element: HTMLElement;

  const render = async (variant?: SkeletonCardVariant): Promise<HTMLElement> => {
    if (variant) fixture.componentRef.setInput('variant', variant);
    await fixture.whenStable();
    return element.querySelector('article') as HTMLElement;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SkeletonCard] }).compileComponents();
    fixture = TestBed.createComponent(SkeletonCard);
    element = fixture.nativeElement;
  });

  it('F-10 AC-1: is the list card without an input', async () => {
    const article = await render();
    expect(article.className).toBe(TEMPLATES[SkeletonCardVariant.Default].root);
  });

  for (const variant of Object.values(SkeletonCardVariant)) {
    it(`F-10 AC-1: draws the ${variant} variant as its template does: its article, hidden from assistive technology, with its blocks pulsing`, async () => {
      const article = await render(variant);
      expect(element.querySelectorAll('article')).toHaveLength(1);
      expect(article.className).toBe(TEMPLATES[variant].root);
      expect(article.getAttribute('aria-hidden')).toBe('true');
      const pulsing = article.querySelectorAll(
        '.animate-pulse.bg-border\\/30.motion-reduce\\:animate-none'
      );
      expect(pulsing).toHaveLength(TEMPLATES[variant].blocks);
    });
  }

  it('F-10 AC-1: the host has no box of its own, so the article stretches to its cell', async () => {
    await render();
    expect(element.classList.contains('contents')).toBe(true);
    expect(element.children).toHaveLength(1);
  });
});
