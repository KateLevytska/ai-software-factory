import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { Badge } from './badge';

@Component({
  imports: [Badge],
  template: `<ht-badge [variant]="variant()" [corner]="corner()">Підтверджено</ht-badge>`,
})
class Host {
  readonly variant = signal(BadgeVariant.Default);
  readonly corner = signal(false);
}

/** The border and dot colours of each variant's template: a state is a dot and a word, never colour alone. */
const LOOK: Record<BadgeVariant, { border: string; dot: string | null }> = {
  [BadgeVariant.Default]: { border: 'border-border', dot: 'bg-text-secondary' },
  [BadgeVariant.Success]: { border: 'border-success', dot: 'bg-success' },
  [BadgeVariant.Warning]: { border: 'border-warning', dot: 'bg-warning' },
  [BadgeVariant.Danger]: { border: 'border-danger', dot: 'bg-danger' },
  [BadgeVariant.Info]: { border: 'border-primary', dot: 'bg-primary' },
  [BadgeVariant.Count]: { border: 'bg-primary', dot: null },
};

describe('Badge', () => {
  it('F-03 AC-1: draws every variant as its template does — its colours, a dot before the words, none on a count', async () => {
    const fixture = TestBed.createComponent(Host);
    const element: HTMLElement = fixture.nativeElement;
    for (const variant of Object.values(BadgeVariant)) {
      fixture.componentInstance.variant.set(variant);
      await fixture.whenStable();
      const badge = element.querySelector('span') as HTMLElement;
      expect(badge.classList.contains(LOOK[variant].border)).toBe(true);
      expect(badge.className).toContain('rounded-badge');
      const dot = badge.querySelector(':scope > span');
      expect(dot === null).toBe(LOOK[variant].dot === null);
      if (LOOK[variant].dot) expect(dot?.classList.contains(LOOK[variant].dot)).toBe(true);
      expect(badge.textContent?.trim()).toBe('Підтверджено');
    }
  });

  it('F-13 AC-1: a badge on a corner is placed on its own box, since its host has none', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.variant.set(BadgeVariant.Count);
    await fixture.whenStable();
    const badge = fixture.nativeElement.querySelector('span') as HTMLElement;
    expect(badge.classList.contains('absolute')).toBe(false);

    fixture.componentInstance.corner.set(true);
    await fixture.whenStable();

    expect(badge.classList.contains('absolute')).toBe(true);
    expect(badge.classList.contains('-top-0.5')).toBe(true);
    expect(badge.classList.contains('-right-0.5')).toBe(true);
  });
});
