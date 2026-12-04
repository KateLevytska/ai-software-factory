import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CoverPhoto } from './cover-photo';
import { PhotoFocus } from './photo-focus.enum';

describe('CoverPhoto', () => {
  let fixture: ComponentFixture<CoverPhoto>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CoverPhoto] }).compileComponents();
    fixture = TestBed.createComponent(CoverPhoto);
    fixture.componentRef.setInput('photo', '/brand/profile-background.webp');
    await fixture.whenStable();
  });

  it('shows the photo as decoration', () => {
    expect(fixture.nativeElement.querySelector('img')?.getAttribute('alt')).toBe('');
  });

  it('keeps the side of its focus in view', async () => {
    fixture.componentRef.setInput('focus', PhotoFocus.Right);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')?.classList).toContain('object-right');
  });

  it('disappears when the photo does not load', async () => {
    fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });

  it("shows the brand's default picture for a record without a photo", async () => {
    fixture.componentRef.setInput('placeholder', '/brand/placeholder.svg');
    fixture.componentRef.setInput('photo', null);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')?.getAttribute('src')).toBe(
      '/brand/placeholder.svg'
    );
  });
});
