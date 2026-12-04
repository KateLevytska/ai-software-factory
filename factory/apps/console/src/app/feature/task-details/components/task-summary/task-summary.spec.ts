import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { buildTask } from '../../../../testing/factory-builders';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import { TaskSummary } from './task-summary';
import { AgentRole, TaskState } from '@contracts';
import { provideRouter } from '@angular/router';

describe('TaskSummary', () => {
  let fixture: ComponentFixture<TaskSummary>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskSummary],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(TaskSummary);
    fixture.componentRef.setInput('task', {
      ...buildTask('B-05', AgentRole.BackendAgent, TaskState.Blocked),
      description: 'A customer books a free room.',
      covers: ['UC-3'],
      operations: ['POST /bookings'],
    });
    await fixture.whenStable();
  });

  const getElement = (): HTMLElement => fixture.nativeElement as HTMLElement;

  it('says what the task is for and what it delivers', () => {
    expect(getElement().textContent).toContain('A customer books a free room.');
    expect(getElement().textContent).toContain('UC-3');
    expect(getElement().textContent).toContain('POST /bookings');
  });

  it('shows where the task stands, its time and pull request, and what to do when it is blocked', async () => {
    fixture.componentRef.setInput('standing', {
      hold: { label: 'Blocked by B-01', detail: 'Waits for B-01 · Schema (In progress)' },
      active: null,
      runs: 3,
      reworksLeft: 0,
      counters: 'run 3 · 0 auto-rework(s) left',
    });
    fixture.componentRef.setInput('time', {
      elapsed: '5 min',
      agents: '3 min',
      checks: '20 s',
      human: '1 min',
    });
    fixture.componentRef.setInput('pullRequest', {
      label: 'Pull request #4 · open',
      url: 'https://github.com/x/y/pull/4',
    });
    fixture.componentRef.setInput('blocked', {
      what: 'The agent did not pass its automatic checks.',
      advice: 'Tell the agent what to do differently.',
      detail: 'lint: unused import',
    });
    await fixture.whenStable();
    expect(getElement().querySelector('[data-hold]')?.textContent).toContain('Blocked by B-01');
    expect(getElement().textContent).toContain('run 3 · 0 auto-rework(s) left');
    expect(getElement().querySelector('[data-time]')?.textContent).toContain(
      'waiting for you 1 min'
    );
    expect(getElement().querySelector('[data-pr] a')?.getAttribute('href')).toBe(
      'https://github.com/x/y/pull/4'
    );
    const blocked = getElement().querySelector('[data-blocked]') as HTMLElement;
    expect(blocked.textContent).toContain(TASK_DETAILS_TEXT.blocked.whatToDo);
    expect(blocked.textContent).toContain('lint: unused import');
  });
});
