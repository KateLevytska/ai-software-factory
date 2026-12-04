import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HotelHeader } from './hotel-header';

@Component({
  imports: [HotelHeader],
  template: `<ht-hotel-header [crumbs]="crumbs">
    <h1 slot="title">Forest Lodge</h1>
    <span slot="stars">4 зірки</span>
    <span slot="place">Яремче, Україна</span>
  </ht-hotel-header>`,
})
class Host {
  readonly crumbs = [{ label: 'Готелі', link: ['/', 'hotels'] }, { label: 'Forest Lodge' }];
}

describe('HotelHeader', () => {
  it('F-21 AC-1: is the way back, the name with its stars and the place in the template’s order', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const header = element.querySelector('header') as HTMLElement;
    expect(header.firstElementChild?.tagName).toBe('HT-BREADCRUMBS');
    expect(header.querySelector('nav a')?.getAttribute('href')).toBe('/hotels');
    expect(element.querySelector('h1')?.textContent).toBe('Forest Lodge');
    const row = header.children[1]?.textContent ?? '';
    expect(row.indexOf('Forest Lodge')).toBeLessThan(row.indexOf('4 зірки'));
    expect(header.querySelector('p')?.textContent).toContain('Яремче, Україна');
    expect(header.querySelector('p ht-icon')?.getAttribute('name')).toBe('map-marker');
  });
});
