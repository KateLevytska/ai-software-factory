import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BOARD_CARD_TEXT } from '@shared/models/board-card.constants';
import type { BoardCardViewModel } from '@shared/models/board-card.model';
import { BoardCard } from './board-card';
import { AgentRole, TaskState, HumanDecisionKind } from '@contracts';

const card: BoardCardViewModel = {
  id: 'F-05',
  title: 'Booking status badge',
  description: 'A badge for the state of a booking.',
  state: TaskState.Done,
  url: '/tasks/F-05',
  counters: 'run 1',
  active: null,
  tests: null,
  hold: null,
  lastReason: null,
  elapsed: '3 min',
  pullRequest: { label: 'Pull request #7 · merged', url: 'https://github.com/x/y/pull/7' },
  actions: [
    { kind: HumanDecisionKind.Reopen, label: BOARD_CARD_TEXT.actions.reopen, secondary: false },
  ],
  priority: undefined,
  prioritizable: false,
  manual: false,
  dependants: 'F-06',
};

describe('BoardCard', () => {
  let fixture: ComponentFixture<BoardCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BoardCard],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(BoardCard);
    fixture.componentRef.setInput('card', card);
    await fixture.whenStable();
  });

  const getElement = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const findButton = (label: string) =>
    [...getElement().querySelectorAll<HTMLButtonElement>('button')].find(element =>
      element.textContent?.includes(label)
    ) as HTMLButtonElement;

  it('names the tests a QA agent runs now, and only while they run', async () => {
    expect(getElement().querySelector('[data-tests]')).toBeNull();
    fixture.componentRef.setInput('card', {
      ...card,
      tests: { role: AgentRole.QaAgent, by: 'QA Agent' },
    });
    await fixture.whenStable();
    expect(getElement().querySelector('[data-tests]')?.textContent).toContain(
      `${BOARD_CARD_TEXT.testsRunning} · QA Agent`
    );
  });

  it('shows the task, its time and its pull request', () => {
    expect(getElement().textContent).toContain('Booking status badge');
    expect(getElement().textContent).toContain('took 3 min');
    expect(getElement().querySelector('a[href^="https"]')?.getAttribute('href')).toBe(
      'https://github.com/x/y/pull/7'
    );
  });

  it('asks to open the comment form, and reports a decision only with a comment', async () => {
    let toggled = 0;
    const decisions: unknown[] = [];
    fixture.componentInstance.toggled.subscribe(() => toggled++);
    fixture.componentInstance.decided.subscribe(item => decisions.push(item));
    findButton(BOARD_CARD_TEXT.comment).click();
    expect(toggled).toBe(1);
    fixture.componentRef.setInput('commenting', true);
    await fixture.whenStable();
    expect(getElement().textContent).toContain(`${BOARD_CARD_TEXT.reopenWarning} F-06`);
    findButton(BOARD_CARD_TEXT.actions.reopen).click();
    expect(decisions).toEqual([]);
    (getElement().querySelector('textarea') as HTMLTextAreaElement).value = 'Hard to read';
    findButton(BOARD_CARD_TEXT.actions.reopen).click();
    expect(decisions).toEqual([{ kind: 'reopen', comment: 'Hard to read' }]);
  });
});
