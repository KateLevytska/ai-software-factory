import { describe, it, expect } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LocalImageDirective } from './local-image.directive';

@Component({
  imports: [LocalImageDirective],
  template: `@if (address()) {
    <img [htLocalSrc]="address()" alt="" (error)="address.set('')" />
  }`,
})
class Host {
  readonly address = signal('blob:http://localhost/preview-1');
}

describe('LocalImageDirective', () => {
  it('F-12 AC-3: draws the picture from the address it is given and follows it when it changes', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const image = (fixture.nativeElement as HTMLElement).querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('blob:http://localhost/preview-1');

    fixture.componentInstance.address.set('blob:http://localhost/preview-2');
    await fixture.whenStable();

    expect(image.getAttribute('src')).toBe('blob:http://localhost/preview-2');
  });
});
