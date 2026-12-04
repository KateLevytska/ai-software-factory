import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ProjectSummary, Task } from '@contracts';
import { buildAgentActivity } from '@shared/utils/build-agent-activity.util';
import { buildRun, buildTask } from '../../../../testing/factory-builders';
import { AGENT_BOARD_TEXT } from '../../models/agent-board.constants';
import { BOARD_CARD_TEXT } from '@shared/models/board-card.constants';
import type { CardDecision } from '@shared/models/board-card.model';
import { AgentBoard } from './agent-board';
import { AgentRole, TaskState, RunStatus, PullRequestState, RunPurpose } from '@contracts';

describe('AgentBoard', () => {
  let fixture: ComponentFixture<AgentBoard>;
  const tasks: Task[] = [
    buildTask('B-01', AgentRole.BackendAgent, TaskState.InProgress),
    {
      ...buildTask('B-02', AgentRole.BackendAgent, TaskState.Created),
      dependsOn: ['B-01'],
      attempt: 0,
    },
    {
      ...buildTask('B-03', AgentRole.BackendAgent, TaskState.Rework),
      attempt: 2,
      lastReason: 'lint: unused import',
    },
    buildTask('F-04', AgentRole.FrontendAgent, TaskState.Review),
    {
      ...buildTask('F-05', AgentRole.FrontendAgent, TaskState.Done),
      pr: {
        branch: 'task/f-05-badge',
        state: PullRequestState.Merged,
        number: 7,
        url: 'https://github.com/x/y/pull/7',
      },
    },
  ];
  const runs = [
    buildRun({
      id: 'R-B-01-1',
      taskId: 'B-01',
      role: AgentRole.BackendAgent,
      status: RunStatus.Running,
    }),
    buildRun({
      id: 'R-F-04-1',
      taskId: 'F-04',
      role: AgentRole.FrontendAgent,
      status: RunStatus.Succeeded,
    }),
    {
      ...buildRun({
        id: 'R-F-04-1-review',
        taskId: 'F-04',
        role: AgentRole.FrontendReviewer,
        status: RunStatus.Running,
      }),
      purpose: RunPurpose.Review,
    },
    buildRun({
      id: 'R-F-05-1',
      taskId: 'F-05',
      role: AgentRole.FrontendAgent,
      status: RunStatus.Succeeded,
    }),
  ];
  const project: Pick<ProjectSummary, 'running' | 'limits' | 'concurrency'> = {
    running: true,
    limits: { 'backend-agent': 2, 'frontend-agent': 2 },
    concurrency: { total: 4, perRole: 1 },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgentBoard],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(AgentBoard);
    fixture.componentRef.setInput('tasks', tasks);
    fixture.componentRef.setInput('runs', runs);
    fixture.componentRef.setInput('project', project);
    fixture.componentRef.setInput('activity', buildAgentActivity(tasks, runs, []));
    await fixture.whenStable();
  });

  const findColumn = (label: string): HTMLElement =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('section')].find(
      (element: HTMLElement) => element.querySelector('h3')?.textContent?.includes(label)
    )!;
  const findCard = (id: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-task="${id}"]`)!;
  const listCardIds = (): string[] =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-task]')].map(
      (element: HTMLElement) => element.getAttribute('data-task') ?? ''
    );
  const findChip = (role: string): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-agent="${role}"]`)!;

  it('only tasks an agent works on now are in progress; a rework waits in To do', () => {
    expect(findColumn('In progress').textContent).toContain('B-01');
    expect(findColumn('To do').textContent).toContain('B-03');
    expect(findColumn('Checks and review').textContent).toContain('F-04');
    expect(findColumn('Done').textContent).toContain('F-05');
  });

  it('keeps a task that waits for its dependencies in the backlog, not on the board (run-3, case 20)', () => {
    expect(findCard('B-02')).toBeNull();
    const link = [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].find(
      (element: HTMLAnchorElement) => element.textContent?.includes(AGENT_BOARD_TEXT.backlog)
    ) as HTMLAnchorElement;
    expect(link.textContent).toContain('1');
    expect(link.getAttribute('href')).toBe('/backlog');
  });

  it('says why nobody works on a task: queued behind its role', () => {
    expect(findCard('B-03').querySelector('[data-hold]')?.textContent).toContain('Rework · queued');
    expect(findCard('B-03').textContent).toContain(
      'Backend Agent: one agent per role at a time; now: B-01'
    );
    expect(findCard('B-03').textContent).toContain('lint: unused import');
  });

  it('marks the agent working on a task now with what it does, and links the pull request', () => {
    const active = findCard('F-04').querySelector('[data-active]') as HTMLElement;
    expect(active.textContent).toContain('Frontend Reviewer');
    expect(active.textContent).toContain('reviewing');
    expect(findCard('B-01').querySelector('[data-active]')?.textContent).toContain('working');
    expect(findCard('F-05').querySelector('a[href^="http"]')?.getAttribute('href')).toBe(
      'https://github.com/x/y/pull/7'
    );
  });

  it('shows in the strip what each agent does and what is next for it', () => {
    expect(findChip('backend-agent').textContent).toContain(`${AGENT_BOARD_TEXT.workingOn} B-01`);
    expect(findChip('product-analyst').textContent).toContain(AGENT_BOARD_TEXT.idle);
  });

  it("choosing an agent shows that agent's board; choosing it again shows every task", async () => {
    findChip('frontend-agent').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.agent()).toBe('frontend-agent');
    expect(findChip('frontend-agent').getAttribute('aria-pressed')).toBe('true');
    expect(listCardIds()).toEqual(['F-04', 'F-05']);

    findChip('frontend-reviewer').click();
    await fixture.whenStable();
    expect(listCardIds()).toEqual(['F-04']);

    findChip('frontend-reviewer').click();
    await fixture.whenStable();
    expect(listCardIds()).toHaveLength(4);
  });

  it('a comment from the card needs text and reports the decision the state allows', async () => {
    const decisions: CardDecision[] = [];
    fixture.componentInstance.decided.subscribe(decision => decisions.push(decision));
    const open = (id: string) =>
      [...findCard(id).querySelectorAll<HTMLButtonElement>('button')].find(element =>
        element.textContent?.includes(BOARD_CARD_TEXT.comment)
      );
    open('F-05')?.click();
    await fixture.whenStable();
    const field = findCard('F-05').querySelector('textarea') as HTMLTextAreaElement;
    const reopen = [...findCard('F-05').querySelectorAll<HTMLButtonElement>('button')].find(
      element => element.textContent?.includes(BOARD_CARD_TEXT.actions.reopen)
    );
    reopen?.click();
    expect(decisions).toEqual([]);
    field.value = 'The badge is hard to read';
    reopen?.click();
    expect(decisions).toEqual([
      { taskId: 'F-05', kind: 'reopen', comment: 'The badge is hard to read' },
    ]);
  });

  it('filters the cards by task state, together with the agent filter (run-3, case 7)', async () => {
    const el: HTMLElement = fixture.nativeElement as HTMLElement;
    const stateChip = el.querySelector('[data-state="REWORK"]') as HTMLButtonElement;
    expect(stateChip.textContent).toContain('1');
    expect(el.querySelectorAll('[data-state]').length).toBe(11);
    const empty = el.querySelector('[data-state="FAILED"]') as HTMLButtonElement;
    expect(empty.textContent).toContain('0');
    expect(empty.disabled).toBe(true);
    stateChip.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.states()).toEqual(['REWORK']);
    expect(el.querySelectorAll('fc-board-card').length).toBe(1);
    expect(el.textContent).toContain('B-03');
    stateChip.click();
    await fixture.whenStable();
    expect(el.querySelectorAll('fc-board-card').length).toBe(4);
  });

  it('finds cards by words and by the agent that ran on them (run-3, case 38)', async () => {
    const el: HTMLElement = fixture.nativeElement as HTMLElement;
    const search = el.querySelector('[data-search]') as HTMLInputElement;
    search.value = 'frontend-reviewer';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.query()).toBe('frontend-reviewer');
    expect(el.querySelectorAll('fc-board-card').length).toBe(1);
    expect(el.textContent).toContain('F-04');
  });
});
