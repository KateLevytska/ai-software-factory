import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AdminRow } from './admin-row';

@Component({
  imports: [AdminRow],
  template: `
    <ht-admin-row>
      <span slot="photo">Фото</span>
      <span slot="title">Forest Lodge</span>
      <span slot="place">Яремче, Україна</span>
      <li slot="facts">4 зірки</li>
      <li slot="facts">12 номерів</li>
      <button slot="actions" type="button">Видалити</button>
    </ht-admin-row>
  `,
})
class Host {}

describe('AdminRow', () => {
  it('F-33 AC-1: places the name as the heading, the place, each fact as an item and the actions', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('article h2')?.textContent?.trim()).toBe('Forest Lodge');
    expect(element.querySelector('article > div > p')?.textContent?.trim()).toBe('Яремче, Україна');
    expect([...element.querySelectorAll('article ul > li')].map(fact => fact.textContent)).toEqual([
      '4 зірки',
      '12 номерів',
    ]);
    expect(element.querySelector('article > div > span')?.textContent).toBe('Фото');
    expect(element.querySelector('article button')?.textContent).toBe('Видалити');
  });
});
