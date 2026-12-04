import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { LinkButtonVariant } from './link-button.constants';
import { LinkButton } from './link-button';

@Component({
  imports: [LinkButton],
  template: `<ht-link-button [variant]="variant()" [link]="['/', 'hotels']" class="w-full"
    ><svg slot="icon"></svg>Знайти</ht-link-button
  >`,
})
class Host {
  readonly variant = signal<LinkButtonVariant>(ButtonVariant.Primary);
}

@Component({
  imports: [LinkButton],
  template: `<ht-link-button [variant]="secondary" href="https://maps.app.goo.gl/x"
    >Мапа</ht-link-button
  >`,
})
class Link {
  protected readonly secondary = ButtonVariant.Secondary;
}

/** What tells the three variants apart in their templates: the border, the fill and the text colour. */
const LOOK: Record<LinkButtonVariant, string[]> = {
  [ButtonVariant.Primary]: ['border-primary', 'bg-primary', 'text-text-inverse'],
  [ButtonVariant.Secondary]: ['border-primary', 'bg-transparent', 'text-primary'],
  [ButtonVariant.Danger]: ['border-danger', 'bg-transparent', 'text-danger'],
};

describe('LinkButton', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ providers: [provideRouter([])] }).compileComponents();
  });

  it('F-07 AC-1: draws each variant as its template does, an `a` that navigates with the icon before the words', async () => {
    const fixture = TestBed.createComponent(Host);
    for (const variant of Object.keys(LOOK) as LinkButtonVariant[]) {
      fixture.componentInstance.variant.set(variant);
      await fixture.whenStable();
      const anchor = (fixture.nativeElement as HTMLElement).querySelector('a') as HTMLAnchorElement;
      expect(anchor.getAttribute('href')).toBe('/hotels');
      for (const name of ['h-control', 'rounded-control', 'border', 'px-5', ...LOOK[variant]])
        expect(anchor.classList.contains(name)).toBe(true);
      // The other variants' colours are not merged in.
      const others = Object.values(LOOK)
        .flat()
        .filter(name => !LOOK[variant].includes(name));
      expect(others.some(name => anchor.classList.contains(name))).toBe(false);
      expect(anchor.firstElementChild?.getAttribute('slot')).toBe('icon');
      expect(anchor.textContent?.trim()).toBe('Знайти');
    }
  });

  it('F-21 AC-1: with an `href` it opens that address in a new tab, as the same button', async () => {
    const fixture = TestBed.createComponent(Link);
    await fixture.whenStable();
    const anchor = (fixture.nativeElement as HTMLElement).querySelector('a') as HTMLAnchorElement;
    expect(anchor.getAttribute('href')).toBe('https://maps.app.goo.gl/x');
    expect(anchor.getAttribute('target')).toBe('_blank');
    expect(anchor.getAttribute('rel')).toBe('noopener');
    expect(anchor.classList.contains('border-primary')).toBe(true);
    expect(anchor.textContent?.trim()).toBe('Мапа');
  });

  it('F-07 AC-1: adds the classes a screen gives it to the link, since the host has no box of its own', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('a')?.classList.contains('w-full')).toBe(true);
    expect(element.querySelector('ht-link-button')?.classList.contains('contents')).toBe(true);
  });
});
