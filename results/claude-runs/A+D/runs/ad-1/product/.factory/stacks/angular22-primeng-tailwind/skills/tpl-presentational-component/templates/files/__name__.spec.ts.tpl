import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { __Name__ } from './__name__';

describe('__Name__', () => {
  let fixture: ComponentFixture<__Name__>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [__Name__] }).compileComponents();
    fixture = TestBed.createComponent(__Name__);
  });

  it('renders the heading input', async () => {
    fixture.componentRef.setInput('heading', 'Example');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('h2')?.textContent?.trim()).toBe('Example');
  });
});
