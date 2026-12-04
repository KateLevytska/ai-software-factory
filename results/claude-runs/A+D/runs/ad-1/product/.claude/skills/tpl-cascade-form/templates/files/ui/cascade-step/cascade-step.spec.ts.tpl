import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CascadeStep } from './cascade-step';

describe('CascadeStep', () => {
  let fixture: ComponentFixture<CascadeStep>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CascadeStep] }).compileComponents();
    fixture = TestBed.createComponent(CascadeStep);
    fixture.componentRef.setInput('label', 'Hotel');
    fixture.componentRef.setInput('open', false);
    await fixture.whenStable();
  });

  it('stays hidden until the steps before it are done', () => {
    expect(fixture.nativeElement.querySelector('fieldset')).toBeNull();
  });

  it('shows its titled group once open', async () => {
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('legend')?.textContent?.trim()).toBe('Hotel');
  });
});
