import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Amenity } from '@shared/api/generated/api-models';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import { AmenityList } from './amenity-list';

describe('AmenityList', () => {
  let fixture: ComponentFixture<AmenityList>;
  let element: HTMLElement;

  const readItems = (): { icon: string | null | undefined; text: string }[] =>
    [...element.querySelectorAll('li')].map(item => ({
      icon: item
        .querySelector('use')
        ?.getAttribute('href')
        ?.replace(/^\/brand\/icons\/|\.svg#icon$/g, ''),
      text: item.textContent?.trim() ?? '',
    }));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AmenityList] }).compileComponents();
    fixture = TestBed.createComponent(AmenityList);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('amenities', [Amenity.Wifi, Amenity.Parking, Amenity.Spa]);
  });

  it('F-08 AC-1: the default variant shows two amenities, each an icon and a word, in a wrapping list', async () => {
    await fixture.whenStable();
    expect(readItems()).toEqual([
      { icon: 'wifi', text: 'Wi-Fi' },
      { icon: 'car', text: 'Паркінг' },
    ]);
    const list = element.querySelector('ul') as HTMLElement;
    expect(list.classList.contains('flex-wrap')).toBe(true);
    expect(list.classList.contains('gap-y-1')).toBe(true);
    expect(element.querySelector('ht-icon')?.classList.contains('size-4')).toBe(true);
    expect(element.classList.contains('contents')).toBe(true);
  });

  it('F-08 AC-1: the tiles variant shows every amenity as a bordered tile with its own icon', async () => {
    fixture.componentRef.setInput('variant', AmenityListVariant.Tiles);
    await fixture.whenStable();
    expect(readItems()).toEqual([
      { icon: 'wifi', text: 'Wi-Fi' },
      { icon: 'car', text: 'Паркінг' },
      { icon: 'amenity-spa', text: 'Спа' },
    ]);
    const list = element.querySelector('ul') as HTMLElement;
    expect(list.classList.contains('grid-cols-2')).toBe(true);
    expect(list.classList.contains('sm:grid-cols-3')).toBe(true);
    const tile = element.querySelector('li') as HTMLElement;
    for (const name of ['min-h-control', 'border', 'bg-canvas', 'on-canvas', 'px-3'])
      expect(tile.classList.contains(name)).toBe(true);
    expect(element.querySelector('ht-icon')?.classList.contains('size-5')).toBe(true);
  });

  it('F-08 AC-1: the features variant shows the keys of a room as icon and word, one the product lacks left out', async () => {
    fixture.componentRef.setInput('variant', AmenityListVariant.Features);
    fixture.componentRef.setInput('features', ['tv', 'unknown', 'sea-view']);
    await fixture.whenStable();
    expect(readItems()).toEqual([
      { icon: 'desktop', text: 'Телевізор' },
      { icon: 'room-feature-sea-view', text: 'Вид на море' },
    ]);
    const list = element.querySelector('ul') as HTMLElement;
    expect(list.classList.contains('gap-y-2')).toBe(true);
    expect(element.querySelector('li')?.classList.contains('inline-flex')).toBe(true);
  });

  it('F-08 AC-1: shows no list items when there is nothing to show', async () => {
    fixture.componentRef.setInput('amenities', []);
    await fixture.whenStable();
    expect(element.querySelectorAll('li')).toHaveLength(0);
  });
});
