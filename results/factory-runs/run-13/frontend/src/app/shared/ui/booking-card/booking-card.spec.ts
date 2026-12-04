import { describe, it, expect, beforeEach } from 'vitest';
import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Photo } from '@shared/api/generated/api-models';
import { BookingCardVariant } from '@shared/models/booking-card-variant.enum';
import { PHOTO_CONFIG } from '@shared/ui/photo/photo.config';
import { BookingCard } from './booking-card';

const PHOTO: Photo = { id: 'p1', small: '/s', medium: '/m', large: '/l' };

@Component({
  imports: [BookingCard],
  template: `
    <ht-booking-card [variant]="variant()" [photo]="photo()" photoAlt="Forest Lodge">
      <span slot="title">Forest Lodge</span>
      <span slot="place">Яремче</span>
      <span slot="dates">10 гру – 13 гру</span>
      <span slot="nights">3 ночі</span>
      <span slot="guests">2 гості</span>
      <span slot="state">Очікує підтвердження</span>
      <span slot="price">9 600</span>
      <a slot="actions" href="/booking">Деталі</a>
      <li slot="hotel">Forest Lodge</li>
      <span slot="room">Стандарт 101</span>
      <li slot="guest">Клієнт Олена Іваненко</li>
      <li slot="phone">+380671234567</li>
    </ht-booking-card>
  `,
})
class Host {
  readonly variant = input(BookingCardVariant.Default);
  readonly photo = input<Photo | null>(PHOTO);
}

describe('BookingCard', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const findArticle = (): HTMLElement => element.querySelector('article') as HTMLElement;
  const readSquashedText = (node: Element): string =>
    node.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
  });

  it('F-08 AC-1: the default variant is the glass article of three columns that stretches to its cell', async () => {
    await fixture.whenStable();
    for (const name of [
      'grid',
      'h-full',
      'overflow-hidden',
      'glass-card',
      'on-glass',
      'sm:grid-cols-[12rem_1fr_auto]',
    ])
      expect(findArticle().classList.contains(name)).toBe(true);
    expect(findArticle().children).toHaveLength(3);
    expect(element.querySelector('ht-booking-card')?.classList.contains('contents')).toBe(true);
  });

  it('F-08 AC-1: the default variant shows the hotel in an h3, the city, dates with nights, guests, then state, price and the action', async () => {
    await fixture.whenStable();
    expect(findArticle().querySelector('h3')?.textContent?.trim()).toBe('Forest Lodge');
    const details = findArticle().children[1] as HTMLElement;
    expect(details.querySelector('ht-icon')?.getAttribute('name')).toBe('map-marker');
    expect([...details.querySelectorAll('p')].map(readSquashedText)).toEqual([
      'Яремче',
      '10 гру – 13 гру · 3 ночі',
      '2 гості',
    ]);
    const side = findArticle().children[2] as HTMLElement;
    expect(readSquashedText(side.querySelector('p') as Element)).toBe('9 600');
    expect(side.firstElementChild?.firstElementChild?.textContent).toBe('Очікує підтвердження');
    expect(side.textContent).toContain('Деталі');
    expect(side.querySelector('a')?.getAttribute('href')).toBe('/booking');
  });

  it('F-08 AC-1: the default variant shows the hotel’s photo, and the default picture when it has none', async () => {
    await fixture.whenStable();
    expect(findArticle().querySelector('img')?.getAttribute('srcset')).toContain('480w');
    fixture.componentRef.setInput('photo', null);
    await fixture.whenStable();
    expect(findArticle().querySelector('img')?.getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
  });

  it('F-08 AC-1: the desk variant is a padded column: the state alone, the period as an h3, a list with the room and guests, the actions last', async () => {
    fixture.componentRef.setInput('variant', BookingCardVariant.Desk);
    await fixture.whenStable();
    for (const name of ['flex', 'h-full', 'flex-col', 'glass-card', 'p-4', 'on-glass'])
      expect(findArticle().classList.contains(name)).toBe(true);
    expect(findArticle().querySelector('figure')).toBeNull();
    expect(findArticle().firstElementChild?.textContent?.trim()).toBe('Очікує підтвердження');
    expect(readSquashedText(findArticle().querySelector('h3') as Element)).toBe(
      '10 гру – 13 гру · 3 ночі'
    );
    const items = [...findArticle().querySelectorAll('ul > li')];
    expect(items.map(readSquashedText)).toEqual([
      'Forest Lodge',
      'Стандарт 101',
      '2 гості',
      'Клієнт Олена Іваненко',
      '+380671234567',
    ]);
    expect(items[1].querySelector('ht-icon')?.getAttribute('name')).toBe('building');
    expect(items[2].querySelector('ht-icon')?.getAttribute('name')).toBe('users');
    const actions = findArticle().lastElementChild as HTMLElement;
    expect(actions.classList.contains('mt-auto')).toBe(true);
    expect(actions.querySelector('a')?.textContent).toBe('Деталі');
  });

  it('F-08 AC-1: the desk variant leaves out the hotel, client and phone lines when the screen passes none', async () => {
    @Component({
      imports: [BookingCard],
      template: `
        <ht-booking-card [variant]="variant">
          <span slot="room">Стандарт 101</span>
          <span slot="guests">2 гості</span>
        </ht-booking-card>
      `,
    })
    class Minimal {
      protected readonly variant = BookingCardVariant.Desk;
    }
    const minimal = TestBed.createComponent(Minimal);
    await minimal.whenStable();
    expect(minimal.nativeElement.querySelectorAll('ul > li')).toHaveLength(2);
  });
});
