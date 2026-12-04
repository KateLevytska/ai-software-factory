import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PROFILE_SAMPLES } from '../../models/profile-samples.constants';
import { ProfileGallery } from './profile-gallery';

describe('ProfileGallery', () => {
  let fixture: ComponentFixture<ProfileGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ProfileGallery] }).compileComponents();
    fixture = TestBed.createComponent(ProfileGallery);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-23 AC-1: shows a section for each of the three components, headed by its tag', () => {
    expect(
      [...element.querySelectorAll('h2[id^="gallery-section-"]')].map(heading =>
        heading.textContent?.trim()
      )
    ).toEqual(['ht-avatar', 'ht-account-row', 'ht-profile-card']);
  });

  it('F-23 AC-1: draws the avatar with the initials and with a photo, the row with and without its action', () => {
    const avatars = [...element.querySelectorAll('ht-avatar')];
    expect(avatars[0].textContent?.trim()).toBe(PROFILE_SAMPLES.initials);
    expect(avatars[1].querySelector('img')).not.toBeNull();
    const rows = [
      ...element.querySelectorAll('ht-gallery-section')[1].querySelectorAll('ht-account-row'),
    ];
    expect(rows[0].querySelector('button')).not.toBeNull();
    expect(rows[1].querySelector('button')).toBeNull();
  });

  it('F-23 AC-3: shows the reason a photo was refused in the second card only', () => {
    const cards = [...element.querySelectorAll('ht-profile-card')];
    expect(cards[0].querySelector('p[role="alert"]')).toBeNull();
    expect(cards[1].querySelector('p[role="alert"]')?.textContent).toBe(PROFILE_SAMPLES.photoError);
  });
});
