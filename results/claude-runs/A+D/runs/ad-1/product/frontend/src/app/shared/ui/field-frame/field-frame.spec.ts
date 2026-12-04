import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FieldFrame } from './field-frame';

describe('FieldFrame', () => {
  let fixture: ComponentFixture<FieldFrame>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FieldFrame] }).compileComponents();
    fixture = TestBed.createComponent(FieldFrame);
    fixture.componentRef.setInput('label', 'E-mail');
    fixture.componentRef.setInput('inputId', 'email');
    fixture.componentRef.setInput('hint', 'name@domain.ua');
    fixture.componentRef.setInput('messages', ['Enter your e-mail.']);
    await fixture.whenStable();
  });

  it('points the label at the input', () => {
    expect(fixture.nativeElement.querySelector('label')?.getAttribute('for')).toBe('email');
  });

  it('shows the hint and the errors under their ids', () => {
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('#email-hint')?.textContent?.trim()).toBe('name@domain.ua');
    expect(element.querySelector('#email-error')?.textContent?.trim()).toBe('Enter your e-mail.');
  });
});
