import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { __Name__Page } from './__name__-page';
import { __NAME___TEXT } from './models/__name__.constants';

describe('__Name__Page', () => {
  let fixture: ComponentFixture<__Name__Page>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [__Name__Page] }).compileComponents();
    fixture = TestBed.createComponent(__Name__Page);
    await fixture.whenStable();
  });

  it('shows the page title from the text constants', () => {
    const heading: HTMLElement | null = fixture.nativeElement.querySelector('h1');
    expect(heading?.textContent?.trim()).toBe(__NAME___TEXT.title);
  });
});
