import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { __Name__Form } from './__name__-form';
import { __Name__FormModel } from '../../models/__name__-form.model';
import { __NAME___FORM_TEXT } from '../../models/__name__-form.constants';

describe('__Name__Form', () => {
  let fixture: ComponentFixture<__Name__Form>;
  let emitted: __Name__FormModel[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [__Name__Form] }).compileComponents();
    fixture = TestBed.createComponent(__Name__Form);
    emitted = [];
    fixture.componentInstance.submitted.subscribe(value => emitted.push(value));
    await fixture.whenStable();
  });

  const submitForm = async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  const findSubmit = (): HTMLButtonElement => fixture.nativeElement.querySelector('button[type="submit"]');

  it('keeps the submit disabled while the form is invalid and enables it once valid', async () => {
    expect(findSubmit().disabled).toBe(true);
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = 'Example';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(findSubmit().disabled).toBe(false);
  });

  it('does not emit and shows the required message when empty', async () => {
    await submitForm();
    expect(emitted).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain(__NAME___FORM_TEXT.titleRequired);
  });

  it('emits the model when valid', async () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = 'Example';
    input.dispatchEvent(new Event('input'));
    await submitForm();
    expect(emitted).toEqual([{ title: 'Example' }]);
  });
});
