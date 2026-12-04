import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { ProjectSnapshot } from '@contracts';
import { EVENT_SOURCE_FACTORY } from '@core/realtime/factory-stream-service/factory-stream-service';
import { FactoryStateService } from './factory-state-service';
import { ProviderKind, AgentRole, RunStatus } from '@contracts';

const loadSnapshot = (costUsd: number): ProjectSnapshot => ({
  project: {
    id: 'p',
    name: 'P',
    description: '',
    domain: 'booking',
    stack: 's',
    provider: ProviderKind.Fake,
    running: false,
    totals: {
      tasks: 0,
      done: 0,
      runs: 1,
      reworks: 0,
      interventions: 0,
      approvals: 0,
      answers: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd,
    },
  },
  tasks: [],
  runs: [
    {
      id: 'R-1',
      taskId: 'F-01',
      attempt: 1,
      role: AgentRole.FrontendAgent,
      provider: ProviderKind.Fake,
      model: 'm',
      status: RunStatus.Running,
      startedAt: '',
      endedAt: null,
      usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      costUsd: 0,
      turns: 0,
      skills: [],
      contextTokens: 0,
    },
  ],
  lastEventSeq: 0,
});

describe('FactoryStateService', () => {
  let state: FactoryStateService;
  let http: HttpTestingController;
  let emit: (data: object) => void = () => undefined;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: EVENT_SOURCE_FACTORY,
          useValue: () => ({
            close: () => undefined,
            removeEventListener: () => undefined,
            addEventListener: (_type: string, handler: (message: { data: string }) => void) =>
              (emit = payload => handler({ data: JSON.stringify(payload) })),
          }),
        },
      ],
    });
    state = TestBed.inject(FactoryStateService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the snapshot, then patches live usage of a running run', async () => {
    const init = state.init();
    http.expectOne('/api/snapshot').flush(loadSnapshot(0));
    await init;
    emit({
      seq: 1,
      type: 'run.usage',
      runId: 'R-1',
      data: {
        usage: { input: 5, output: 7, cacheRead: 0, cacheWrite: 0 },
        costUsd: 0.12,
        turns: 3,
      },
    });
    expect(state.runs()[0].costUsd).toBe(0.12);
    expect(state.runs()[0].turns).toBe(3);
  });

  it('reports an unreachable orchestrator', async () => {
    const init = state.init();
    http.expectOne('/api/snapshot').flush(null, { status: 502, statusText: 'Bad Gateway' });
    await init;
    expect(state.error()).toContain('not reachable');
  });
});
