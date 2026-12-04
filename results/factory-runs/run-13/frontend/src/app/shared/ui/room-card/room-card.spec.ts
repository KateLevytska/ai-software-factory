import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Photo } from '@shared/api/generated/api-models';
import { PHOTO_CONFIG } from '@shared/ui/photo/photo.config';
import { RoomCard } from './room-card';

const PHOTO: Photo = { id: 'p1', small: '/s', medium: '/m', large: '/l' };

@Component({
  imports: [RoomCard],
  template: `
    <ht-room-card [photo]="photo" photoAlt="Стандарт з видом на ліс">
      <span slot="title">Стандарт з видом на ліс</span>
      <span slot="category">Двомісний</span>
      <span slot="facts">1 кімната · 2 гості · 22 м²</span>
      <ul slot="features">
        <li>Wi-Fi</li>
      </ul>
      <span slot="night">3 200</span>
      <span slot="stay">9 600</span>
      <span slot="nights">3 ночі</span>
      <button slot="action" type="button">Забронювати</button>
    </ht-room-card>
  `,
})
class Host {
  photo: Photo | null = PHOTO;
}

describe('RoomCard', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const findArticle = (): HTMLElement => element.querySelector('article') as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-08 AC-1: is the glass article of three columns from sm — photo, details, price and action — with no box of its own', () => {
    for (const name of [
      'grid',
      'overflow-hidden',
      'glass-card',
      'on-glass',
      'sm:grid-cols-[15rem_1fr_auto]',
    ])
      expect(findArticle().classList.contains(name)).toBe(true);
    expect(findArticle().children).toHaveLength(3);
    expect(element.querySelector('ht-room-card')?.classList.contains('contents')).toBe(true);
  });

  it('F-08 AC-1: shows the name in an h3 beside the category badge, then the facts and the features', () => {
    const heading = findArticle().querySelector('h3') as HTMLElement;
    expect(heading.textContent?.trim()).toBe('Стандарт з видом на ліс');
    expect(heading.nextElementSibling?.tagName).toBe('HT-BADGE');
    expect(heading.nextElementSibling?.textContent?.trim()).toBe('Двомісний');
    expect(findArticle().querySelector('p')?.textContent).toBe('1 кімната · 2 гості · 22 м²');
    expect(findArticle().querySelector('ul li')?.textContent).toBe('Wi-Fi');
  });

  it('F-08 AC-1: shows the price per night, the price for the stay with its nights, and the action under them', () => {
    const column = findArticle().children[2] as HTMLElement;
    expect(column.classList.contains('border-border')).toBe(true);
    expect(
      [...column.querySelectorAll('p > span')].map(span =>
        span.textContent?.replace(/\s+/g, ' ').trim()
      )
    ).toEqual(['3 200 / ніч', '9 600 за 3 ночі']);
    expect(column.lastElementChild?.tagName).toBe('BUTTON');
  });

  it('F-08 AC-1: shows the room’s photo, and the default picture with its alt text when it has none', async () => {
    expect(findArticle().querySelector('img')?.getAttribute('srcset')).toContain('480w');
    const bare = TestBed.createComponent(RoomCard);
    bare.componentRef.setInput('photoAlt', 'Стандарт');
    await bare.whenStable();
    const image = bare.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe(PHOTO_CONFIG.placeholder);
    expect(image.getAttribute('alt')).toBe('Стандарт');
  });
});
