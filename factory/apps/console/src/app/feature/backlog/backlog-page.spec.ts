import { describe, it, expect, beforeEach } from 'vitest';
import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ProjectSnapshot, Task } from '@contracts';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { BacklogPage } from './backlog-page';
import { BACKLOG_TEXT } from './models/backlog.constants';
import { TaskState, TaskPriority } from '@contracts';

const buildTask = (id: string, state: Task['state'], extra: Partial<Task> = {}): Task =>
  ({
    id,
    title: `Task ${id}`,
    kind: 'new-routed-screen',
    role: id.startsWith('B') ? 'backend-agent' : 'frontend-agent',
    state,
    attempt: 0,
    dependsOn: [],
    acceptanceCriteria: [],
    domainRules: [],
    gate: null,
    ...extra,
  }) as unknown as Task;

describe('BacklogPage', () => {
  let fixture: ComponentFixture<BacklogPage>;
  const snapshot = signal<ProjectSnapshot | null>(null);
  const state = {
    snapshot,
    tasks: computed(() => snapshot()?.tasks ?? []),
    runs: computed(() => snapshot()?.runs ?? []),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BacklogPage],
      providers: [provideRouter([]), { provide: FactoryStateService, useValue: state }],
    }).compileComponents();
    fixture = TestBed.createComponent(BacklogPage);
  });

  it('lists only CREATED tasks, by priority then id, with what each still waits for', async () => {
    snapshot.set({
      tasks: [
        buildTask('B-01', TaskState.InProgress),
        buildTask('B-10', TaskState.Created, { dependsOn: ['B-01'] }),
        buildTask('B-02', TaskState.Created, { dependsOn: ['B-01'] }),
        buildTask('F-03', TaskState.Created, { priority: TaskPriority.High }),
        buildTask('F-01', TaskState.Done),
      ],
    } as unknown as ProjectSnapshot);
    await fixture.whenStable();
    const rows = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-task]'),
    ].map((row: Element) => row.getAttribute('data-task'));
    expect(rows).toEqual(['F-03', 'B-02', 'B-10']);
    // The card and the note under it (what the task waits for) share one backlog row.
    const b02: HTMLElement = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-backlog="B-02"]'
    )!;
    expect(b02.textContent).toContain(BACKLOG_TEXT.waitsFor);
    expect(b02.textContent).toContain('B-01');
    expect(b02.textContent).toContain('In progress');
    const t03: HTMLElement = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-backlog="F-03"]'
    )!;
    expect(t03.textContent).toContain(BACKLOG_TEXT.ready);
  });

  it('says when the backlog is empty', async () => {
    snapshot.set({ tasks: [buildTask('F-01', TaskState.Open)] } as unknown as ProjectSnapshot);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(BACKLOG_TEXT.empty);
  });
});
