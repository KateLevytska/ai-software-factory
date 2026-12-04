import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HotelGlance } from './hotel-glance';

@Component({
  imports: [HotelGlance],
  template: `
    <ht-hotel-glance>
      <span slot="title">Forest Lodge</span>
      <span slot="place">Яремче, Україна</span>
      <p>Номер: Стандарт</p>
    </ht-hotel-glance>
  `,
})
class Host {}

describe('HotelGlance', () => {
  it('F-27 AC-2: shows the hotel’s name and place, then what the screen adds under them', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent.replace(/\s+/g, ' ');
    expect(text.indexOf('Forest Lodge')).toBeGreaterThanOrEqual(0);
    expect(text.indexOf('Forest Lodge')).toBeLessThan(text.indexOf('Яремче, Україна'));
    expect(text.indexOf('Яремче, Україна')).toBeLessThan(text.indexOf('Номер: Стандарт'));
  });
});
