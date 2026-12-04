import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookingDetails } from './booking-details';

@Component({
  imports: [BookingDetails],
  template: `
    <ht-booking-details createdAt="8 груд. 2026, 14:32" timeZone="Kyiv, GMT+2" [hotelLink]="link()">
      <span slot="title">Forest Lodge</span>
      <span slot="place">Яремче, Україна</span>
      <span slot="room">Стандарт з видом на ліс</span>
      <span slot="state">Підтверджено</span>
      <p slot="reason">Номер закрито</p>
      <p slot="summary">Підсумок</p>
    </ht-booking-details>
  `,
})
class Host {
  readonly link = signal<string[] | null>(['/', 'hotels', 'h-1']);
}

describe('BookingDetails', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-25 AC-3: shows the room, the reason, the stay, when it was made in the hotel’s zone and the hotel’s page', () => {
    const text = element.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('Номер: Стандарт з видом на ліс');
    expect(text).toContain('Номер закрито');
    expect(text).toContain('Підсумок');
    expect(text).toContain('Створено 8 груд. 2026, 14:32. Дати — за часом готелю: Kyiv, GMT+2.');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/hotels/h-1');
  });

  it('F-25 AC-3: has no link to a hotel that has no page any more', async () => {
    fixture.componentInstance.link.set(null);
    await fixture.whenStable();
    expect(element.querySelector('a')).toBeNull();
  });
});
