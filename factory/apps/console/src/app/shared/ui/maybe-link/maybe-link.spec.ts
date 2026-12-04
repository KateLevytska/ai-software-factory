import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MaybeLink } from './maybe-link';

describe('MaybeLink', () => {
  let fixture: ComponentFixture<MaybeLink>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MaybeLink] }).compileComponents();
    fixture = TestBed.createComponent(MaybeLink);
    fixture.componentRef.setInput('label', 'Pull request #7');
  });

  it('is a link that opens in a new tab when there is an address', async () => {
    fixture.componentRef.setInput('url', 'https://github.com/x/y/pull/7');
    await fixture.whenStable();
    const link: HTMLAnchorElement = (fixture.nativeElement as HTMLElement).querySelector('a')!;
    expect(link.getAttribute('href')).toBe('https://github.com/x/y/pull/7');
    expect(link.target).toBe('_blank');
  });

  it('is plain text without an address', async () => {
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('a')).toBeNull();
    expect(fixture.nativeElement.textContent.trim()).toBe('Pull request #7');
  });
});
