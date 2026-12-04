import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { CodeResend } from './code-resend';

describe('CodeResend', () => {
  let fixture: ComponentFixture<CodeResend>;
  let element: HTMLElement;
  let requests: number;

  const findButton = () => element.querySelector('button') as HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CodeResend] }).compileComponents();
    fixture = TestBed.createComponent(CodeResend);
    element = fixture.nativeElement;
    requests = 0;
    fixture.componentInstance.resendRequested.subscribe(() => requests++);
    await fixture.whenStable();
  });

  it('F-16 AC-4: asks «Не отримали лист?» beside a text button that is a button, not a submit', () => {
    expect(element.querySelector('p')?.textContent).toBe(CODE_STEP_TEXT.question);
    expect(findButton().textContent).toContain(CODE_STEP_TEXT.resend);
    expect(findButton().type).toBe('button');
    expect(findButton().getAttribute('aria-label')).toContain(CODE_STEP_TEXT.resend);
  });

  it('F-16 AC-4: asks for a new code when pressed, and not while a code is being sent', async () => {
    findButton().click();
    expect(requests).toBe(1);
    fixture.componentRef.setInput('busy', true);
    await fixture.whenStable();
    expect(findButton().disabled).toBe(true);
    findButton().click();
    expect(requests).toBe(1);
  });
});
