import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { FactoryEvent, Run } from '@contracts';
import { RunInspector } from './run-inspector';
import { AgentRole, ProviderKind, RunStatus, EventType } from '@contracts';

const run: Run = {
  id: 'R-F-02-1',
  taskId: 'F-02',
  attempt: 1,
  role: AgentRole.FrontendAgent,
  provider: ProviderKind.Fake,
  model: 'claude-sonnet-5-5',
  status: RunStatus.Failed,
  startedAt: '',
  endedAt: '',
  usage: { input: 1000, output: 500, cacheRead: 20000, cacheWrite: 3000 },
  costUsd: 0.0123,
  turns: 6,
  skills: ['fe-naming'],
  contextTokens: 9000,
};

const buildEvent = (
  seq: number,
  type: FactoryEvent['type'],
  data: Record<string, unknown>
): FactoryEvent => ({
  seq,
  ts: '2026-11-18T10:00:00Z',
  type,
  projectId: 'p',
  taskId: 'F-02',
  runId: run.id,
  data,
});

describe('RunInspector', () => {
  let fixture: ComponentFixture<RunInspector>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RunInspector] }).compileComponents();
    fixture = TestBed.createComponent(RunInspector);
    fixture.componentRef.setInput('run', run);
    fixture.componentRef.setInput('events', [
      buildEvent(1, EventType.RunContextBuilt, {
        sources: [
          { layer: 'core', ref: 'agents/frontend-agent/agent.md', tokens: 300 },
          { layer: 'stack', ref: 'fe-naming', tokens: 600 },
          { layer: 'domain', ref: 'booking-date-range-nights', tokens: 100 },
        ],
      }),
      buildEvent(2, EventType.RunToolCall, { tool: 'Read', input: '../factory/checks/run.mjs' }),
      buildEvent(3, EventType.RunToolResult, {
        tool: 'Read',
        outcome: 'denied',
        detail: '[factory policy] outside the product repository',
      }),
      buildEvent(4, EventType.RunToolCall, { tool: 'Bash', input: 'npm run test:ci' }),
      buildEvent(5, EventType.RunToolResult, { tool: 'Bash', outcome: 'ok', detail: '3 passed' }),
      buildEvent(6, EventType.QualityCheck, { gate: 'tests', outcome: 'fail', detail: 'AC-1' }),
    ]);
    await fixture.whenStable();
  });

  it('shows the context share of each layer', () => {
    const stack: HTMLElement = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-layer="stack"]'
    )!;
    expect(stack.textContent).toContain('600 tokens · 60%');
    expect(stack.textContent).toContain('fe-naming');
    expect(fixture.nativeElement.querySelector('[data-layer="local"]')).toBeNull();
  });

  it('lists steps newest first, each tool call with what it returned, and highlights failures', () => {
    const items: HTMLElement[] = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('ol li'),
    ];
    const lines = items.map(li => li.textContent?.replace(/\s+/g, ' ').trim());
    expect(lines).toEqual([
      expect.stringContaining('Check failed: the tests · AC-1'),
      expect.stringContaining('Bash · npm run test:ci — ✓'),
      expect.stringContaining(
        'Read · ../factory/checks/run.mjs — denied by the factory · outside the product repository'
      ),
    ]);
    expect(items[0].classList).toContain('text-error');
    expect(items[2].classList).toContain('text-error');
    expect(items[1].classList).not.toContain('text-error');
  });

  it('sums input tokens including the cache and shows the cost', () => {
    expect(fixture.nativeElement.querySelector('[data-metric="input"]').textContent.trim()).toBe(
      '24,000'
    );
    expect(fixture.nativeElement.querySelector('[data-metric="cost"]').textContent.trim()).toBe(
      '$0.012'
    );
  });
});
