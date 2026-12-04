import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MosaicSpan } from '@shared/models/mosaic-span.enum';
import { PhotoCard } from './photo-card';

@Component({
  imports: [PhotoCard],
  template: `<ht-photo-card
    heading="Hotel Lviv"
    [photo]="photo()"
    [link]="['/hotels', 'h-1']"
    [span]="span"
  >
    <span cardBadge>★★★★</span>
    <p>Lviv</p>
  </ht-photo-card>`,
})
class Host {
  readonly photo = signal<string | null>('/samples/cards/card-1.webp');
  readonly span = MosaicSpan.Wide;
}

describe('PhotoCard', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('links the whole card to the item page', () => {
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    expect(link.getAttribute('href')).toBe('/hotels/h-1');
    expect(link.querySelector('h3')?.textContent?.trim()).toBe('Hotel Lviv');
  });

  it('puts the badge in the corner and the facts under the heading', () => {
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.absolute.top-4 [cardBadge]')?.textContent).toBe('★★★★');
    expect(element.querySelector('h3 + p')?.textContent).toBe('Lviv');
  });

  it('takes its columns in the mosaic', () => {
    expect(fixture.nativeElement.querySelector('ht-photo-card').className).toContain(
      MosaicSpan.Wide
    );
  });

  it('keeps the scrim background when the photo does not load', async () => {
    fixture.nativeElement.querySelector('img[fill]').dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img[fill]')).toBeNull();
  });
});
