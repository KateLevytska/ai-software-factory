import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GallerySection } from './gallery-section';

@Component({
  imports: [GallerySection],
  template: `
    <ht-gallery-section tag="ht-button"><p>one</p></ht-gallery-section>
    <ht-gallery-section tag="ht-badge"><p>two</p></ht-gallery-section>
  `,
})
class Host {}

describe('GallerySection', () => {
  it('F-03 AC-1: heads its content by the component’s tag, and names the section by that heading', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const sections = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('section'));
    expect(sections.map(section => section.querySelector('h2')?.textContent)).toEqual([
      'ht-button',
      'ht-badge',
    ]);
    expect(sections[0].querySelector('p')?.textContent).toBe('one');
    for (const section of sections)
      expect(section.getAttribute('aria-labelledby')).toBe(section.querySelector('h2')?.id);
    expect(sections[0].getAttribute('aria-labelledby')).not.toBe(
      sections[1].getAttribute('aria-labelledby')
    );
  });
});
