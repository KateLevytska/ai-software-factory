import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Avatar } from './avatar';

const PHOTO = {
  id: 'p-1',
  small: '/photos/p-1/s.webp',
  medium: '/photos/p-1/m.webp',
  large: '/photos/p-1/l.webp',
};

describe('Avatar', () => {
  let fixture: ComponentFixture<Avatar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Avatar] }).compileComponents();
    fixture = TestBed.createComponent(Avatar);
    fixture.componentRef.setInput('initials', 'ОІ');
  });

  it('F-23 AC-1: shows the initials when the person has no photo', async () => {
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.trim()).toBe('ОІ');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });

  it('F-23 AC-1: shows the photo, with its renditions as srcset, instead of the initials', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    await fixture.whenStable();
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toContain(PHOTO.large);
    expect(image.getAttribute('srcset')).toContain(PHOTO.small);
    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });

  it('F-23 AC-3: falls back to the initials when the photo file does not load', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent.trim()).toBe('ОІ');
  });

  it('F-23 AC-3: tries a replaced photo again after the former one failed', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
    fixture.componentRef.setInput('photo', { ...PHOTO, id: 'p-2', large: '/photos/p-2/l.webp' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toContain('p-2');
  });

  it('F-23 AC-1: reads the photo from the origin it is told, not only from the API', async () => {
    fixture.componentRef.setInput('photo', PHOTO);
    fixture.componentRef.setInput('origin', 'https://files.example');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe(
      `https://files.example${PHOTO.large}`
    );
  });
});
