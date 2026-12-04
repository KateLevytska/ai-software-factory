import { describe, it, expect, beforeEach } from 'vitest';
import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Photo } from '@shared/api/generated/api-models';
import { HotelCardVariant } from '@shared/models/hotel-card-variant.enum';
import { PHOTO_CONFIG } from '@shared/ui/photo/photo.config';
import { HotelCardView } from './hotel-card';

const PHOTO: Photo = { id: 'p1', small: '/s', medium: '/m', large: '/l' };

@Component({
  imports: [HotelCardView],
  template: `
    <ht-hotel-card
      [variant]="variant()"
      [photo]="photo()"
      origin=""
      photoAlt="Forest Lodge"
      [link]="['/hotels', 'h1']"
    >
      <span slot="title">Forest Lodge</span>
      <span slot="stars">4 зірки</span>
      <span slot="place">Яремче, Україна</span>
      <span slot="score">4,6</span>
      <span slot="amenities">Wi-Fi</span>
      <span slot="price">3 200</span>
      <button slot="action" type="button">Переглянути</button>
      <span slot="city">Яремче</span>
      <span slot="rooms">5 вільних номерів сьогодні</span>
    </ht-hotel-card>
  `,
})
class Host {
  readonly variant = input(HotelCardVariant.Default);
  readonly photo = input<Photo | null>(null);
}

describe('HotelCardView', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const findArticle = (): HTMLElement => element.querySelector('article') as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
  });

  it('F-08 AC-1: the default variant is the glass article that stretches to its cell, the photo beside its content from sm', async () => {
    await fixture.whenStable();
    for (const name of [
      'flex',
      'h-full',
      'flex-col',
      'overflow-hidden',
      'glass-card',
      'on-glass',
      'sm:flex-row',
    ])
      expect(findArticle().classList.contains(name)).toBe(true);
    const figure = findArticle().querySelector('figure') as HTMLElement;
    expect(figure.classList.contains('sm:w-60')).toBe(true);
    expect(figure.classList.contains('sm:shrink-0')).toBe(true);
    expect(element.querySelector('ht-hotel-card')?.classList.contains('contents')).toBe(true);
  });

  it('F-08 AC-1: the default variant puts the name in an h3, then the place, score, amenities, «від … / ніч» and the action', async () => {
    await fixture.whenStable();
    expect(findArticle().querySelector('h3')?.textContent?.trim()).toBe('Forest Lodge');
    const text = findArticle().textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('Яремче, Україна');
    expect(text).toContain('від 3 200 / ніч');
    expect(text.indexOf('4,6')).toBeLessThan(text.indexOf('Wi-Fi'));
    const action = findArticle().querySelector('button') as HTMLElement;
    expect(action.textContent).toBe('Переглянути');
    expect(action.parentElement?.classList.contains('justify-between')).toBe(true);
    expect(findArticle().querySelector('.mt-auto')?.contains(action)).toBe(true);
  });

  it('F-08 AC-1: the default variant shows the hotel’s photo with its alt text, and the default picture when it has none', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    await fixture.whenStable();
    expect(findArticle().querySelector('img')?.getAttribute('srcset')).toContain('480w');
    expect(findArticle().querySelector('img')?.getAttribute('alt')).toBe('Forest Lodge');

    fixture.componentRef.setInput('photo', null);
    await fixture.whenStable();
    expect(findArticle().querySelector('img')?.getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
  });

  it('F-08 AC-1: the photo variant is a full photo under a scrim with the text over it, the name in an h3 and none of the list card’s parts @BKG-HOME-001 @BKG-INV-004', async () => {
    fixture.componentRef.setInput('variant', HotelCardVariant.Photo);
    await fixture.whenStable();
    for (const name of [
      'group',
      'relative',
      'isolate',
      'h-full',
      'min-h-72',
      'w-full',
      'justify-end',
      'bg-scrim',
      'on-scrim',
    ])
      expect(findArticle().classList.contains(name)).toBe(true);
    expect(findArticle().classList.contains('glass-card')).toBe(false);
    expect(findArticle().querySelector('img')?.getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
    expect(findArticle().querySelector('.bg-linear-to-t')).not.toBeNull();
    expect(findArticle().querySelector('h3')?.textContent?.trim()).toBe('Forest Lodge');
    expect(findArticle().textContent).toContain('Яремче');
    expect(findArticle().textContent).toContain('5 вільних номерів сьогодні');
    expect(findArticle().textContent).not.toContain('від');
    expect(findArticle().querySelector('button')).toBeNull();
  });

  it('F-08 AC-1: the photo variant shows the hotel’s photo with its srcset and falls back to the default picture when the file does not load', async () => {
    fixture.componentRef.setInput('variant', HotelCardVariant.Photo);
    fixture.componentRef.setInput('photo', PHOTO);
    await fixture.whenStable();
    const image = findArticle().querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('/l');
    expect(image.getAttribute('srcset')).toContain('480w');
    expect(image.getAttribute('alt')).toBe('Forest Lodge');

    image.dispatchEvent(new Event('error'));
    await fixture.whenStable();

    expect(findArticle().querySelector('img')?.getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
  });

  it('F-08 AC-1: the photo variant without a photo of its own shows the default picture', async () => {
    @Component({
      imports: [HotelCardView],
      template: `<ht-hotel-card [variant]="variant" />`,
    })
    class Bare {
      protected readonly variant = HotelCardVariant.Photo;
    }
    const bare = TestBed.createComponent(Bare);
    await bare.whenStable();
    expect(bare.nativeElement.querySelector('img')?.getAttribute('src')).toBe(
      PHOTO_CONFIG.placeholder
    );
  });

  it('F-08 AC-1: the photo variant’s arrow opens the hotel and is named after it', async () => {
    fixture.componentRef.setInput('variant', HotelCardVariant.Photo);
    await fixture.whenStable();
    const link = findArticle().querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/hotels/h1');
    expect(link.classList.contains('size-control')).toBe(true);
    expect(link.classList.contains('bg-primary')).toBe(true);
    const names = (link.getAttribute('aria-labelledby') ?? '')
      .split(' ')
      .map(
        id =>
          element.querySelector(`[id="${id}"]`)?.getAttribute('aria-label') ??
          element.querySelector(`[id="${id}"]`)?.textContent?.trim()
      );
    expect(names.join(' ')).toBe('Відкрити готель Forest Lodge');
  });
});
