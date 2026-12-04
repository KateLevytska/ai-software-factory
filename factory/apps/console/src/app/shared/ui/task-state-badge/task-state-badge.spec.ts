import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TaskStateBadge } from './task-state-badge';

describe('TaskStateBadge', () => {
  let fixture: ComponentFixture<TaskStateBadge>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TaskStateBadge] }).compileComponents();
    fixture = TestBed.createComponent(TaskStateBadge);
  });

  it('shows the label and tone of the state', async () => {
    fixture.componentRef.setInput('state', 'WAITING');
    await fixture.whenStable();
    const badge: HTMLElement = (fixture.nativeElement as HTMLElement).querySelector('span')!;
    expect(badge.textContent?.trim()).toBe('Waiting for you');
    expect(badge.dataset['tone']).toBe('warning');
  });
});
