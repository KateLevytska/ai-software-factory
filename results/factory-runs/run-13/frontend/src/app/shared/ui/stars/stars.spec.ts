import { describe, it, expect } from 'vitest';
import { Component, LOCALE_ID, signal } from '@angular/core';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { TestBed } from '@angular/core/testing';
import { Stars } from './stars';

@Component({ imports: [Stars], template: `<ht-stars [count]="count()" />` })
class Host {
  readonly count = signal(4);
}

describe('Stars', () => {
  async function render() {
    await TestBed.configureTestingModule({
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return fixture;
  }

  it('F-19 AC-3: draws as many star icons as the hotel has and says the number in words', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    for (const [count, words] of [
      [1, '1 зірка'],
      [3, '3 зірки'],
      [5, '5 зірок'],
    ] as const) {
      fixture.componentInstance.count.set(count);
      await fixture.whenStable();
      expect(element.querySelectorAll('ht-icon')).toHaveLength(count);
      expect(element.querySelector('.sr-only')?.textContent?.trim()).toBe(words);
    }
  });

  it('F-19 AC-3: hides the icons from assistive technology, so only the words are read', async () => {
    const fixture = await render();
    const icons = (fixture.nativeElement as HTMLElement).querySelector('[aria-hidden="true"]');
    expect(icons?.querySelectorAll('ht-icon')).toHaveLength(4);
  });
});
