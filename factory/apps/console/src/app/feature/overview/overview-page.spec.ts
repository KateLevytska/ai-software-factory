import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ApprovalView, FactoryEvent, ProjectSnapshot } from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { APPROVAL_TEXT } from '@shared/models/approval.constants';
import { buildEvent } from '../../testing/factory-builders';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { StreamStatus } from '@core/realtime/stream-status.enum';
import { OverviewPage } from './overview-page';
import { OVERVIEW_TEXT } from './models/overview.constants';
import {
  ProviderKind,
  AgentRole,
  TaskState,
  ApprovalGate,
  WaitingReason,
  EventType,
  FactoryMode,
} from '@contracts';

const snapshot: ProjectSnapshot = {
  project: {
    id: 'hotel-booking',
    name: 'Hotel Booking',
    description: 'Hotel room booking',
    domain: 'booking@0.1.0',
    stack: 'angular22',
    provider: ProviderKind.Fake,
    running: false,
    totals: {
      tasks: 1,
      done: 0,
      runs: 1,
      reworks: 0,
      interventions: 0,
      approvals: 0,
      answers: 0,
      inputTokens: 10,
      outputTokens: 5,
      costUsd: 0.01,
    },
  },
  tasks: [
    {
      id: 'F-01',
      projectId: 'hotel-booking',
      title: 'App shell and hotel theme',
      role: AgentRole.FrontendAgent,
      kind: 'k',
      state: TaskState.Waiting,
      dependsOn: [],
      acceptanceCriteria: [],
      domainRules: [],
      gate: ApprovalGate.Theme,
      attempt: 1,
      blockedReason: null,
      updatedAt: '',
    },
  ],
  runs: [],
  lastEventSeq: 0,
};

const approval: ApprovalView = {
  taskId: 'F-01',
  gate: ApprovalGate.Theme,
  waitingFor: WaitingReason.Approval,
  summary: 'Theme and layout shell.',
  decision: 'How the product looks.',
  facts: [],
  questions: [],
  files: [],
  pr: null,
};

describe('OverviewPage', () => {
  let fixture: ComponentFixture<OverviewPage>;
  const state = {
    snapshot: signal<ProjectSnapshot | null>(snapshot),
    approvals: signal<readonly ApprovalView[]>([approval]),
    error: signal<string | null>(null),
    connection: signal<StreamStatus>(StreamStatus.Open),
    events: signal<readonly FactoryEvent[]>([]),
    start: vi.fn(async () => undefined),
    pause: vi.fn(async () => undefined),
    reset: vi.fn(async () => undefined),
    decide: vi.fn(async () => undefined),
    setMode: vi.fn(async () => undefined),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OverviewPage],
      providers: [
        provideRouter([]),
        { provide: FactoryStateService, useValue: state },
        {
          provide: FactoryApiService,
          useValue: { workspaceFileUrl: (path: string) => `/api/${path}` },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(OverviewPage);
    await fixture.whenStable();
  });

  const findButton = (label: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')].find(
      (element: HTMLElement) => element.textContent?.trim() === label
    ) as HTMLButtonElement | undefined;

  it('shows the project, its connection and the waiting approval', () => {
    const text: string = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Hotel Booking');
    expect(text).toContain(OVERVIEW_TEXT.connection[StreamStatus.Open]);
    expect(text).toContain(APPROVAL_TEXT.titles.theme);
    expect(text).toContain('How the product looks.');
  });

  it('says that a paused factory starts nothing', () => {
    expect(fixture.nativeElement.querySelector('[data-paused]')?.textContent).toContain(
      OVERVIEW_TEXT.pausedBanner
    );
  });

  it('starts the factory when it is paused', () => {
    findButton(OVERVIEW_TEXT.start)?.click();
    expect(state.start).toHaveBeenCalled();
  });

  it('switches to manual mode from the header', () => {
    findButton('Manual')?.click();
    expect(state.setMode).toHaveBeenCalledWith(FactoryMode.Manual);
  });

  it('in manual mode points to the Agent lab instead of Start', async () => {
    state.snapshot.set({ ...snapshot, project: { ...snapshot.project, mode: FactoryMode.Manual } });
    await fixture.whenStable();
    const banner = fixture.nativeElement.querySelector('[data-paused]') as HTMLElement;
    expect(banner.textContent).toContain(OVERVIEW_TEXT.manualBanner);
    expect(banner.textContent).toContain(OVERVIEW_TEXT.openLab);
    state.snapshot.set(snapshot);
  });

  it('forwards an approval from the attention panel', () => {
    findButton(APPROVAL_TEXT.approve)?.click();
    expect(state.decide).toHaveBeenCalledWith('F-01', { kind: 'approve', answers: [] }, {});
  });

  it('shows the agent board, and choosing an agent narrows the activity to it', async () => {
    const buildMovedEvent = (seq: number, to: string, agent: AgentRole) =>
      buildEvent(seq, EventType.TaskStateChanged, {
        taskId: agent === AgentRole.FrontendAgent ? 'F-01' : 'B-01',
        data: { from: 'READY', to },
        agent,
      });
    state.events.set([
      buildMovedEvent(1, 'IN_PROGRESS', AgentRole.FrontendAgent),
      buildMovedEvent(2, 'DONE', AgentRole.BackendAgent),
    ]);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('fc-agent-board')).not.toBeNull();
    const readFeed = (): string =>
      (fixture.nativeElement as HTMLElement).querySelector('fc-activity-feed')!.textContent;
    expect(readFeed()).toContain('Done');

    const frontend = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-agent="frontend-agent"]'
    ) as HTMLButtonElement;
    frontend.click();
    await fixture.whenStable();
    expect(readFeed()).toContain('Open → In progress');
    expect(readFeed()).not.toContain('Done');
  });

  it('shows the orchestrator error', async () => {
    state.error.set('The orchestrator is not reachable.');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      'not reachable'
    );
  });
});
