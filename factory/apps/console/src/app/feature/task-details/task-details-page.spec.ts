import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import type { ProjectSnapshot, Run, Task } from '@contracts';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { TaskDetailsPage } from './task-details-page';
import { TASK_DETAILS_TEXT } from './models/task-details.constants';
import { AgentRole, TaskState, ProviderKind, RunStatus } from '@contracts';

const task: Task = {
  id: 'F-02',
  projectId: 'p',
  title: 'Stay search page',
  role: AgentRole.FrontendAgent,
  kind: 'New routed screen',
  state: TaskState.InProgress,
  dependsOn: ['F-01'],
  acceptanceCriteria: [{ id: 'AC-1', text: 'Guests choose dates' }],
  domainRules: ['BKG-INV-003'],
  gate: null,
  attempt: 1,
  blockedReason: null,
  updatedAt: '',
};

const run = (status: Run['status']): Run => ({
  id: 'R-F-02-1',
  taskId: 'F-02',
  attempt: 1,
  role: AgentRole.FrontendAgent,
  provider: ProviderKind.Fake,
  model: 'm',
  status,
  startedAt: '',
  endedAt: null,
  usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  costUsd: 0,
  turns: 0,
  skills: [],
  contextTokens: 0,
});

describe('TaskDetailsPage', () => {
  let fixture: ComponentFixture<TaskDetailsPage>;
  let http: HttpTestingController;
  const state = {
    version: signal(0),
    snapshot: signal<ProjectSnapshot | null>(null),
    decide: vi.fn(async () => undefined),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskDetailsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FactoryStateService, useValue: state },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TaskDetailsPage);
    fixture.componentRef.setInput('taskId', 'F-02');
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http
      .expectOne('/api/tasks/F-02')
      .flush({ task, runs: [run(RunStatus.Running)], events: [], approval: null });
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const findButton = (label: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')].find(
      (element: HTMLElement) => element.textContent?.trim() === label
    ) as HTMLButtonElement | undefined;

  it('shows criteria, rules and the selected run', () => {
    const text: string = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Stay search page');
    expect(text).toContain('Guests choose dates');
    expect(text).toContain('BKG-INV-003');
    expect(text).toContain('R-F-02-1 · work · running');
  });

  it('lets a human stop a running agent', () => {
    findButton(TASK_DETAILS_TEXT.stop)?.click();
    expect(state.decide).toHaveBeenCalledWith('F-02', { kind: 'stop' });
  });

  it('does not send a correction without a comment', () => {
    state.decide.mockClear();
    findButton(TASK_DETAILS_TEXT.correct)?.click();
    expect(state.decide).not.toHaveBeenCalled();
  });
});
