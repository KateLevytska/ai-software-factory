import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { AgentMark } from './agent-mark';

describe('AgentMark', () => {
  let fixture: ComponentFixture<AgentMark>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AgentMark] }).compileComponents();
    fixture = TestBed.createComponent(AgentMark);
    fixture.componentRef.setInput('role', 'review-agent');
    await fixture.whenStable();
  });

  it('shows the role mark in the role colour and reads out the full name', () => {
    const avatar: HTMLElement = (fixture.nativeElement as HTMLElement).querySelector(
      '[aria-hidden="true"]'
    )!;
    expect(avatar.textContent?.trim()).toBe('RV');
    expect(avatar.classList).toContain(AGENT_ROLE_PRESENTATION['review-agent'].avatarClass);
    expect(avatar.classList).toContain('rounded-full');
    expect(fixture.nativeElement.querySelector('.sr-only')?.textContent).toBe('Review Agent');
  });
});
