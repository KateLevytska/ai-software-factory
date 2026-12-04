import { BrandReview } from '@shared/ui/brand-review/brand-review';
import { By } from '@angular/platform-browser';
import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ApprovalView } from '@contracts';
import { APPROVAL_TEXT } from '@shared/models/approval.constants';
import type { ApprovalDecision } from '@shared/models/approval.model';
import { buildTask } from '../../../testing/factory-builders';
import { ApprovalCard } from './approval-card';
import { ApprovalGate, WaitingReason, AgentRole, TaskState, FontCategory } from '@contracts';

const view: ApprovalView = {
  taskId: 'P-01',
  gate: ApprovalGate.ProductSpec,
  waitingFor: WaitingReason.Approval,
  summary: 'Specified 4 use cases.',
  decision: 'What the product does and for whom.',
  facts: [{ label: 'Use cases (2)', items: ['UC-1 · Search — GUEST', 'UC-2 · Book — CUSTOMER'] }],
  questions: [
    { id: 'Q-1', text: 'How does a guest sign in?', options: ['Password', 'One-time code'] },
    { id: 'Q-2', text: 'Which currency?' },
  ],
  files: ['docs/product/specification.md', 'frontend/public/brand/logo.svg'],
  pr: null,
};

describe('ApprovalCard', () => {
  let fixture: ComponentFixture<ApprovalCard>;
  const decisions: ApprovalDecision[] = [];

  beforeEach(async () => {
    decisions.length = 0;
    await TestBed.configureTestingModule({
      imports: [ApprovalCard],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(ApprovalCard);
    fixture.componentRef.setInput(
      'task',
      buildTask('P-01', AgentRole.ProductAnalyst, TaskState.Waiting)
    );
    fixture.componentRef.setInput('view', view);
    fixture.componentRef.setInput('fileUrl', (path: string) => `/api/file/${path}`);
    fixture.componentInstance.decided.subscribe(decision => decisions.push(decision));
    await fixture.whenStable();
  });

  const getElement = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const findButton = (label: string): HTMLButtonElement =>
    [...getElement().querySelectorAll<HTMLButtonElement>('button')].find(element =>
      element.textContent?.includes(label)
    ) as HTMLButtonElement;

  it('shows what is decided, what the agent did, the facts and the pictures of the run', () => {
    expect(getElement().textContent).toContain(APPROVAL_TEXT.titles['product-spec']);
    expect(getElement().textContent).toContain('What the product does and for whom.');
    expect(getElement().textContent).toContain('UC-2 · Book — CUSTOMER');
    const image = getElement().querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('/api/file/frontend/public/brand/logo.svg');
  });

  it('cannot be approved until every question has an answer; the answers travel with the approval', async () => {
    expect(findButton(APPROVAL_TEXT.approve).disabled).toBe(true);
    expect(getElement().querySelector('[data-missing]')?.textContent).toContain('2');
    (
      getElement().querySelector('[data-question="Q-1"] input[type="radio"]') as HTMLInputElement
    ).click();
    const own = getElement().querySelector('[data-question="Q-2"] textarea') as HTMLTextAreaElement;
    own.value = 'UAH';
    own.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(findButton(APPROVAL_TEXT.approve).disabled).toBe(false);
    findButton(APPROVAL_TEXT.approve).click();
    expect(decisions).toEqual([
      {
        taskId: 'P-01',
        kind: 'approve',
        answers: [
          { questionId: 'Q-1', answer: 'Password' },
          { questionId: 'Q-2', answer: 'UAH' },
        ],
      },
    ]);
  });

  it('sends back only with a comment', () => {
    findButton(APPROVAL_TEXT.sendBack).click();
    expect(decisions).toEqual([]);
    const field = getElement().querySelector(
      'textarea[id^="approval-comment-"]'
    ) as HTMLTextAreaElement;
    field.value = 'Only the first release';
    field.dispatchEvent(new Event('input'));
    findButton(APPROVAL_TEXT.sendBack).click();
    expect(decisions).toEqual([
      { taskId: 'P-01', kind: 'correct', comment: 'Only the first release' },
    ]);
  });

  it('a waiver is decided by one of two buttons per finding and sent at once (run-3, case 19)', async () => {
    fixture.componentRef.setInput('view', {
      ...view,
      gate: null,
      waitingFor: 'waiver',
      questions: [
        {
          id: 'W-1',
          text: 'coverage-new-files in user-role.enum.ts: the agent says the check is wrong here',
          options: ['Waive: the check is wrong here', 'Reject: fix the code'],
        },
      ],
    });
    await fixture.whenStable();
    expect(getElement().querySelector('[data-question="W-1"] textarea')).toBeNull();
    expect(findButton(APPROVAL_TEXT.approve)).toBeUndefined();
    findButton(APPROVAL_TEXT.waive).click();
    await fixture.whenStable();
    expect(decisions).toEqual([
      {
        taskId: 'P-01',
        kind: 'approve',
        answers: [{ questionId: 'W-1', answer: 'Waive: the check is wrong here' }],
      },
    ]);
  });

  it('the brand is approved only when every item of it is ticked (run-8 BUG-38)', async () => {
    fixture.componentRef.setInput('view', {
      ...view,
      taskId: 'D-01',
      gate: ApprovalGate.Brand,
      questions: [],
      brand: {
        name: 'Hata.to',
        palette: { primary: '#5b3df5' },
        fonts: { heading: 'Montserrat', body: 'Inter' },
        logo: 'frontend/public/brand/logo.svg',
        favicon: 'frontend/public/brand/favicon.svg',
      },
    });
    await fixture.whenStable();
    expect(findButton(APPROVAL_TEXT.approve).disabled).toBe(true);
    expect(getElement().querySelector('[data-brand-unticked]')).not.toBeNull();
    for (const tick of getElement().querySelectorAll<HTMLInputElement>('[data-tick] input')) {
      tick.checked = true;
      tick.dispatchEvent(new Event('change'));
    }
    await fixture.whenStable();
    expect(findButton(APPROVAL_TEXT.approve).disabled).toBe(false);
    findButton(APPROVAL_TEXT.approve).click();
    expect(decisions.at(-1)?.approvedItems).toEqual([
      'logo@frontend/public/brand/logo.svg',
      'colour:primary@#5b3df5',
      'favicon@frontend/public/brand/favicon.svg',
    ]);
  });

  it('waits while her photo is compressed, so it is not left out (run-8 BUG-38)', async () => {
    fixture.componentRef.setInput('view', {
      ...view,
      taskId: 'D-01',
      gate: ApprovalGate.Brand,
      questions: [],
      brand: {
        name: 'Hata.to',
        palette: { primary: '#5b3df5' },
        fonts: { heading: 'Montserrat', body: 'Inter' },
        logo: 'frontend/public/brand/logo.svg',
        favicon: 'frontend/public/brand/favicon.svg',
      },
    });
    await fixture.whenStable();
    const card = fixture.debugElement.query(By.directive(BrandReview))
      .componentInstance as BrandReview;
    const ready = {
      name: null,
      scheme: null,
      fonts: null,
      palette: {},
      uploads: {},
      colourConflicts: 0,
      keepsConflicts: false,
      approvedItems: [],
      allApproved: true,
      compressing: false,
    };
    card.changed.emit({ ...ready, compressing: true });
    await fixture.whenStable();
    expect(findButton(APPROVAL_TEXT.approve).disabled).toBe(true);
    expect(getElement().querySelector('[data-brand-compressing]')).not.toBeNull();
    card.changed.emit(ready);
    await fixture.whenStable();
    expect(findButton(APPROVAL_TEXT.approve).disabled).toBe(false);
  });

  it('offers the Factory’s fonts on the brand card and sends the ones she chose (DEF-DS-08)', async () => {
    fixture.componentRef.setInput('view', {
      ...view,
      taskId: 'D-01',
      gate: ApprovalGate.Brand,
      questions: [],
      brand: {
        name: 'Hata.to',
        palette: { primary: '#5b3df5' },
        fonts: { heading: 'Montserrat', body: 'Inter' },
        logo: 'frontend/public/brand/logo.svg',
        favicon: 'frontend/public/brand/favicon.svg',
      },
      fontChoice: {
        options: [{ family: 'Lora', category: FontCategory.Serif, stack: "'Lora', serif" }],
        stylesheet: 'https://fonts.googleapis.com/css2?family=Lora&display=swap',
      },
    });
    await fixture.whenStable();
    expect(getElement().querySelector('[data-brand-fonts]')).not.toBeNull();
    const card = fixture.debugElement.query(By.directive(BrandReview))
      .componentInstance as BrandReview;
    card.changed.emit({
      name: null,
      scheme: null,
      fonts: { heading: 'Lora', body: 'Lora' },
      palette: {},
      uploads: {},
      colourConflicts: 0,
      keepsConflicts: false,
      approvedItems: [],
      allApproved: true,
      compressing: false,
    });
    await fixture.whenStable();
    findButton(APPROVAL_TEXT.approve).click();
    expect(decisions.at(-1)?.brand).toEqual({ fonts: { heading: 'Lora', body: 'Lora' } });
  });
});
