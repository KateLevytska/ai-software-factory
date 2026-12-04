import { describe, it, expect } from 'vitest';
import { Component, signal } from '@angular/core';
import { DeferBlockState } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { buildMapEmbedUrl } from '@shared/utils/build-map-embed-url.util';
import { HOTEL_INFO_TEXT } from './hotel-info.constants';
import { HotelInfo } from './hotel-info';

const PLACE = { latitude: 48.45, longitude: 24.57 };
const LINK = 'https://maps.app.goo.gl/forest';

@Component({
  imports: [HotelInfo],
  template: `<ht-hotel-info [mapLink]="link" [location]="place">
    <span slot="description">Дерев’яний готель</span>
    <ul slot="amenities">
      <li>Wi-Fi</li>
    </ul>
    @if (hasScore()) {
      <p slot="score">Оцінка 4,6</p>
    }
  </ht-hotel-info>`,
})
class Host {
  readonly link = LINK;
  readonly place = PLACE;
  readonly hasScore = signal(true);
}

describe('HotelInfo', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return fixture;
  }

  it('F-21 AC-1: shows the description and the amenities, the score and the map link that opens in a new tab', async () => {
    const element: HTMLElement = (await render()).nativeElement;
    const [about, place] = [...element.querySelectorAll('section')];
    expect(about?.querySelector('h2')?.textContent).toBe(HOTEL_INFO_TEXT.about);
    expect(about?.textContent).toContain('Дерев’яний готель');
    expect(about?.querySelectorAll('li')).toHaveLength(1);
    expect(place?.textContent).toContain('Оцінка 4,6');
    const link = place?.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(LINK);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('aria-label')).toBe(HOTEL_INFO_TEXT.mapLinkName);
    expect(link.textContent?.trim()).toBe(HOTEL_INFO_TEXT.map);
  });

  it('F-21 AC-1: draws the hotel’s map from its coordinates once the block is loaded', async () => {
    const fixture = await render();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('iframe')).toBeNull();
    const [block] = await fixture.getDeferBlocks();
    await block?.render(DeferBlockState.Complete);
    const frame = element.querySelector('iframe') as HTMLIFrameElement;
    expect(frame.getAttribute('src')).toBe(buildMapEmbedUrl(PLACE));
    expect(frame.title).toBe(HOTEL_INFO_TEXT.mapTitle);
  });

  it('F-21 AC-1: a hotel without a score has only the map in its second card', async () => {
    const fixture = await render();
    fixture.componentInstance.hasScore.set(false);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Оцінка 4,6');
  });
});
