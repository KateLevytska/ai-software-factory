import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AgentRole, TaskState, type Task } from '@contracts';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { buildTask } from '../../testing/factory-builders';
import { ArchivePage } from './archive-page';

const done = (id: string, role: AgentRole, updatedAt: string): Task => ({
  ...buildTask(id, role, TaskState.Done),
  updatedAt,
});

describe('ArchivePage', () => {
  const tasks = signal<Task[]>([
    done('F-01', AgentRole.FrontendAgent, '2026-11-20T10:00:00.000Z'),
    done('B-01', AgentRole.BackendAgent, '2026-11-22T10:00:00.000Z'),
    buildTask('F-02', AgentRole.FrontendAgent, TaskState.Open),
  ]);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ArchivePage],
      providers: [
        provideRouter([]),
        {
          provide: FactoryStateService,
          useValue: { snapshot: signal({}), tasks, runs: signal([]) },
        },
      ],
    }).compileComponents();
  });

  const listIds = (element: HTMLElement): (string | null)[] =>
    [...element.querySelectorAll('[data-task]')].map(row => row.getAttribute('data-task'));

  it('lists every done task, the newest first, and narrows them to one agent', async () => {
    const fixture = TestBed.createComponent(ArchivePage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(listIds(element)).toEqual(['B-01', 'F-01']);
    const select = element.querySelector('[data-role]') as HTMLSelectElement;
    select.value = AgentRole.FrontendAgent;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(listIds(element)).toEqual(['F-01']);
  });
});
