import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PhotoBackdrop } from './photo-backdrop';

@Component({
  imports: [PhotoBackdrop],
  template: `<__prefix__-photo-backdrop [photo]="photo()"><h1>My profile</h1></__prefix__-photo-backdrop>`,
})
class Host {
  readonly photo = signal<string | null>('/brand/profile-background.webp');
}

describe('PhotoBackdrop', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('shows the page on the decorative brand photo', () => {
    const photo: HTMLImageElement = fixture.nativeElement.querySelector('img[fill]');
    expect(photo.getAttribute('alt')).toBe('');
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('My profile');
  });
});
