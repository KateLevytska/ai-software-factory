import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ProjectSummary } from '@contracts';
import { OVERVIEW_TEXT } from '../../models/overview.constants';
import { KpiTiles } from './kpi-tiles';
import { ProviderKind } from '@contracts';

const project: ProjectSummary = {
  id: 'hotel-booking',
  name: 'Hotel Booking',
  description: '',
  domain: 'booking',
  stack: 'angular22',
  provider: ProviderKind.Subscription,
  running: false,
  totals: {
    tasks: 6,
    done: 6,
    runs: 4,
    reworks: 1,
    interventions: 2,
    approvals: 3,
    answers: 5,
    inputTokens: 1200,
    outputTokens: 300,
    costUsd: 0.4567,
  },
  timing: {
    startedAt: '2026-11-19T10:00:00.000Z',
    elapsedMs: 3_900_000,
    workMs: 1_500_000,
    agentMs: 1_800_000,
    checksMs: 200_000,
    humanMs: 600_000,
    byRole: {},
  },
};

describe('KpiTiles', () => {
  let fixture: ComponentFixture<KpiTiles>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KpiTiles] }).compileComponents();
    fixture = TestBed.createComponent(KpiTiles);
    fixture.componentRef.setInput('project', project);
    await fixture.whenStable();
  });

  const findKpi = (name: string) =>
    (fixture.nativeElement.querySelector(`[data-kpi="${name}"]`) as HTMLElement).textContent
      ?.replace(/\s+/g, ' ')
      .trim();

  it('shows progress, runs, reworks and the decisions of the person, approvals apart from corrections', () => {
    expect(findKpi('tasks')).toBe('6 / 6');
    expect(findKpi('runs')).toBe('4');
    expect(findKpi('reworks')).toBe('1');
    expect(findKpi('human')).toBe('5');
    expect(findKpi('human-split')).toBe('3 approvals · 5 answers · 2 corrections');
  });

  it('formats tokens and cost, and says how the cost is billed', () => {
    expect(findKpi('tokens')).toBe('1,200 / 300');
    expect(findKpi('cost')).toBe('$0.457');
    expect(findKpi('billing')).toBe(OVERVIEW_TEXT.kpi.billing.subscription);
  });

  it('shows the work time first, then the time since the start, agents, checks and waiting for the person', () => {
    expect(findKpi('time')).toBe('25 min');
    expect(findKpi('time-split')).toBe(
      'since the start 1 h 05 min · agents 30 min · checks 3 min 20 s · waiting for you 10 min'
    );
  });
});
