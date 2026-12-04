import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { HeroBanner } from './hero-banner';

@Component({
  imports: [HeroBanner],
  template: `<ht-hero-banner>
    <h1 slot="title">Title</h1>
    <span slot="lead">Lead</span>
    <a slot="actions" href="/one">One</a>
    <a slot="actions" href="/two">Two</a>
  </ht-hero-banner>`,
})
class Host {}

describe('HeroBanner', () => {
  it('F-20 AC-3: leaves no broken frame when the hero photo does not load', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    element.querySelector('img')?.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(element.querySelector('img')).toBeNull();
  });

  const render = async (): Promise<HTMLElement> => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return fixture.nativeElement;
  };

  it('F-20 AC-1: puts the title, the lead and the actions in the template’s places over the hero photo', async () => {
    const element = await render();
    expect(element.querySelector('section h1')?.textContent).toBe('Title');
    expect(element.querySelector('p')?.textContent?.trim()).toBe('Lead');
    const actions = element.querySelector('div.sm\\:flex-row') as HTMLElement;
    expect([...actions.querySelectorAll('a')].map(link => link.textContent)).toEqual([
      'One',
      'Two',
    ]);
    const photo = element.querySelector('img') as HTMLImageElement;
    expect(photo.getAttribute('alt')).toBe('');
    expect(photo.getAttribute('src')).toContain(BRAND_CONFIG.heroPhotoSrc);
  });

  it('F-20 AC-1: has no box of its own, so the section is the root', async () => {
    const element = await render();
    const host = element.querySelector('ht-hero-banner');
    expect(host?.classList.contains('contents')).toBe(true);
    expect(host?.children).toHaveLength(1);
  });
});
