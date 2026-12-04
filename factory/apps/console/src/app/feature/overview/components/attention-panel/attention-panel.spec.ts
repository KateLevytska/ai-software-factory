import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ApprovalView } from '@contracts';
import { APPROVAL_TEXT } from '@shared/models/approval.constants';
import { buildTask } from '../../../../testing/factory-builders';
import { OVERVIEW_TEXT } from '../../models/overview.constants';
import { AttentionPanel, TaskDecision } from './attention-panel';
import { ApprovalGate, WaitingReason, AgentRole, TaskState } from '@contracts';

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

describe('AttentionPanel', () => {
  let fixture: ComponentFixture<AttentionPanel>;
  let decisions: TaskDecision[];

  const findCard = (id: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-task="${id}"]`)!;
  const findButton = (id: string, label: string) =>
    [...findCard(id).querySelectorAll<HTMLButtonElement>('button')].find(
      element => element.textContent?.trim() === label
    )!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AttentionPanel],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(AttentionPanel);
    decisions = [];
    fixture.componentInstance.decided.subscribe(decision => decisions.push(decision));
    fixture.componentRef.setInput('tasks', [
      { ...buildTask('F-01', AgentRole.FrontendAgent, TaskState.Waiting), gate: 'theme' },
      {
        ...buildTask('F-06', AgentRole.FrontendAgent, TaskState.Blocked),
        blockedReason:
          'quality gates still failing after 2 automatic rework(s): lint: unused import',
      },
      buildTask('F-02', AgentRole.FrontendAgent, TaskState.Done),
    ]);
    fixture.componentRef.setInput('approvals', [approval]);
    await fixture.whenStable();
  });

  it('shows the approval card of a waiting task and, for a blocked one, what happened and what to do', () => {
    expect(findCard('F-01').textContent).toContain('How the product looks.');
    expect(findCard('F-06').textContent).toContain('did not pass its automatic checks');
    expect(findCard('F-06').textContent).toContain(OVERVIEW_TEXT.blocked.whatToDo);
    expect(findCard('F-06').textContent).toContain('lint: unused import');
    expect(findCard('F-02')).toBeNull();
  });

  it('forwards an approval and a resume with its comment', () => {
    findButton('F-01', APPROVAL_TEXT.approve).click();
    const field = findCard('F-06').querySelector('textarea')!;
    field.value = 'Remove the import';
    field.dispatchEvent(new Event('input'));
    findButton('F-06', OVERVIEW_TEXT.blocked.resume).click();
    expect(decisions).toEqual([
      { taskId: 'F-01', kind: 'approve', answers: [] },
      { taskId: 'F-06', kind: 'resume', comment: 'Remove the import' },
    ]);
  });
});
