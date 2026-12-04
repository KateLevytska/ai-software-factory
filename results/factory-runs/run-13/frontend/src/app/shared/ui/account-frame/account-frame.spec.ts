import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { AccountFrame } from './account-frame';

@Component({
  imports: [AccountFrame],
  template: '<ht-account-frame><p>page</p></ht-account-frame>',
})
class Host {}

describe('AccountFrame', () => {
  it('F-26 AC-2: shows its page over the brand’s profile photo, which only decorates', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const photo = element.querySelector('img');
    expect(photo?.getAttribute('alt')).toBe('');
    expect(photo?.getAttribute('src')).toContain(BRAND_CONFIG.profilePhotoSrc.split('/').pop());
    expect(element.querySelector('p')?.textContent).toBe('page');
  });
});
