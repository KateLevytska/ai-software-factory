import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PROFILE_PHOTO_CONFIG } from '@shared/config/profile-photo.config';
import { PhotoProblem } from '@shared/models/photo-problem.enum';
import { ProfileCard } from './profile-card';

const BYTES_IN_MEGABYTE = 1024 * 1024;
/** The limit in the person's words, built from `photos.maxUploadBytes`, never written again. */
const PHOTO_LIMIT = `${PROFILE_PHOTO_CONFIG.maxBytes / BYTES_IN_MEGABYTE} MB`;

const TEXTS = {
  changePhoto: 'Change photo',
  photoHint: `JPG, PNG or WebP, up to ${PHOTO_LIMIT}`,
  photoProblems: {
    [PhotoProblem.Type]: 'JPG, PNG or WebP only',
    [PhotoProblem.Size]: `Up to ${PHOTO_LIMIT}`,
  },
  emailConfirmed: 'E-mail confirmed',
  emailPending: 'Waiting for confirmation',
};

describe('ProfileCard', () => {
  let fixture: ComponentFixture<ProfileCard>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ProfileCard] }).compileComponents();
    fixture = TestBed.createComponent(ProfileCard);
    fixture.componentRef.setInput('firstName', 'Kateryna');
    fixture.componentRef.setInput('lastName', 'Koval');
    fixture.componentRef.setInput('roleLabel', 'Customer');
    fixture.componentRef.setInput('email', 'kateryna@hotel.ua');
    fixture.componentRef.setInput('emailConfirmed', true);
    fixture.componentRef.setInput('texts', TEXTS);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  const choose = async (file: File): Promise<void> => {
    const picker = element.querySelector('#profile-photo') as HTMLInputElement;
    Object.defineProperty(picker, 'files', { value: [file], configurable: true });
    picker.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  it('DEF-ACC-12: names the user with the role and says the e-mail is confirmed', () => {
    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Kateryna Koval (Customer)');
    expect(element.textContent).toContain(TEXTS.emailConfirmed);
  });

  it('DEF-ACC-11: shows the initials without a photo', () => {
    expect(element.querySelector('span[aria-hidden]')?.textContent?.trim()).toBe('KK');
  });

  it('DEF-ACC-11: passes on an allowed photo', async () => {
    let chosen: File | undefined;
    fixture.componentInstance.photoChosen.subscribe(file => (chosen = file));
    const photo = new File(['photo'], 'me.png', { type: 'image/png' });
    await choose(photo);
    expect(chosen).toBe(photo);
  });

  it('DEF-ACC-11: explains a refused photo and sends nothing', async () => {
    let chosen = false;
    fixture.componentInstance.photoChosen.subscribe(() => (chosen = true));
    await choose(new File(['gif'], 'me.gif', { type: 'image/gif' }));
    expect(chosen).toBe(false);
    expect(element.textContent).toContain(TEXTS.photoProblems[PhotoProblem.Type]);
  });
});
