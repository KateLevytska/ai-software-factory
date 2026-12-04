import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import type { ApprovalView, BrandLook, Task } from '@contracts';
import { buildApprovalQuestions } from '@shared/utils/build-approval-questions.util';
import { APPROVAL_TEXT, IMAGE_FILE, WAITING_FOR } from '@shared/models/approval.constants';
import { BRAND_TEXT } from '@shared/models/brand.constants';
import type {
  ApprovalDecision,
  BrandVariantPick,
  BrandVariantsAsk,
} from '@shared/models/approval.model';
import { ApprovalFacts } from '@shared/ui/approval-facts/approval-facts';
import { ApprovalQuestions } from '@shared/ui/approval-questions/approval-questions';
import { BrandReview, type BrandReviewChange } from '@shared/ui/brand-review/brand-review';
import { BrandLookPicker } from '@shared/ui/brand-look/brand-look';
import { TaskStateBadge } from '@shared/ui/task-state-badge/task-state-badge';
import { MaybeLink } from '@shared/ui/maybe-link/maybe-link';
import { PrototypeViewer } from '@shared/ui/prototype-viewer/prototype-viewer';
import { WaitingReason, HumanDecisionKind } from '@contracts';
import { buildApprovalDecision } from '@shared/utils/build-approval-decision.util';

/**
 * What a person decides at a task that waits (thesis 2.5.3: Q_human): what the
 * agent did, the facts of its result, pictures it made, and its questions. The
 * approval is possible only when every question has an answer; the answers travel
 * with it and become decisions for all later runs.
 */
@Component({
  selector: 'fc-approval-card',
  imports: [
    ApprovalFacts,
    ApprovalQuestions,
    BrandReview,
    BrandLookPicker,
    Button,
    MaybeLink,
    NgOptimizedImage,
    PrototypeViewer,
    RouterLink,
    TaskStateBadge,
  ],
  templateUrl: './approval-card.html',
})
export class ApprovalCard {
  readonly task = input.required<Task>();
  readonly view = input.required<ApprovalView>();
  /** Link to the task page; omitted on the task page itself. */
  readonly taskUrl = input<string | null>(null);
  /** Turns a repository path into the address of its picture. */
  readonly fileUrl = input<(path: string) => string>(path => path);
  readonly decided = output<ApprovalDecision>();
  readonly variantsAsked = output<BrandVariantsAsk>();
  readonly variantChosen = output<BrandVariantPick>();

  protected readonly text = APPROVAL_TEXT;
  protected readonly brandText = BRAND_TEXT;
  /** Answers typed or chosen so far, by question id. */
  private readonly answers = signal<Readonly<Record<string, string>>>({});
  /** Brand gate: colours and files the person changed. */
  private readonly brandChange = signal<BrandReviewChange | null>(null);
  /** Brand gate: the look she chose, none while she keeps the product's (DEF-UI-04). */
  private readonly chosenLook = signal<BrandLook | null>(null);
  protected readonly look = computed(() => this.chosenLook() ?? this.view().brandLook ?? null);
  /** The comment being typed. */
  protected readonly draft = signal('');

  protected readonly title = computed(() => {
    const view = this.view();
    if (view.waitingFor && view.waitingFor !== WaitingReason.Approval)
      return this.text.waiting[view.waitingFor];
    return view.gate ? this.text.titles[view.gate] : this.text.waiting.approval;
  });
  /** A waiver card: one decision per finding, by two buttons (run-3, case 19). */
  protected readonly waiver = computed(() => this.view().waitingFor === WAITING_FOR.waiver);
  protected readonly approveLabel = computed(() =>
    this.view().waitingFor === WAITING_FOR.answers ? this.text.sendAnswers : this.text.approve
  );
  /** Images that failed to load: they are not shown at all (FE-PERF-05). */
  private readonly brokenImages = signal<ReadonlySet<string>>(new Set());
  protected readonly images = computed(() => {
    const url = this.fileUrl();
    const broken = this.brokenImages();
    // The brand review shows the logo and favicon itself, with the choice of the person's own.
    if (this.view().brand) return [];
    return this.view()
      .files.filter(path => IMAGE_FILE.test(path))
      .map(path => ({ path, url: url(path) }))
      .filter(image => !broken.has(image.url));
  });
  protected readonly questions = computed(() =>
    buildApprovalQuestions(this.view().questions, this.view().facts, this.answers())
  );
  protected readonly missing = computed(
    () => this.questions().filter(question => !question.answer.trim()).length
  );
  /** The owner's colours that do not fit wait until they are changed or knowingly kept (run-6). */
  protected readonly coloursUndecided = computed(() => {
    const change = this.brandChange();
    return Boolean(change?.colourConflicts) && !change?.keepsConflicts;
  });
  /** The brand card: every item ticked before the brand is approved (run-8 BUG-38). */
  protected readonly brandUnticked = computed(
    () => Boolean(this.view().brand) && !this.brandChange()?.allApproved
  );
  /** Her photo is still being compressed: approving now would leave it out. */
  protected readonly brandCompressing = computed(() => Boolean(this.brandChange()?.compressing));
  protected readonly approveBlocked = computed(
    () =>
      this.missing() > 0 ||
      this.coloursUndecided() ||
      this.brandUnticked() ||
      this.brandCompressing()
  );
  protected readonly pullRequest = computed(() => {
    const pr = this.view().pr;
    if (!pr) return null;
    return {
      label: pr.number
        ? `${this.text.pullRequest} #${pr.number} · ${pr.state}`
        : `${this.text.branch} ${pr.branch}`,
      url: pr.url ?? null,
    };
  });

  protected changeBrand(change: BrandReviewChange): void {
    this.brandChange.set(change);
  }

  protected changeLook(look: BrandLook): void {
    this.chosenLook.set(look);
  }

  protected answer(questionId: string, value: string): void {
    this.answers.update(all => ({ ...all, [questionId]: value }));
  }

  /** A waiver decision; the card is sent as soon as every finding has one. */
  protected decideWaiver(questionId: string, option: string): void {
    this.answer(questionId, option);
    if (!this.missing()) this.approve();
  }

  protected approve(): void {
    if (this.approveBlocked()) return;
    this.decided.emit(
      buildApprovalDecision({
        taskId: this.task().id,
        comment: this.draft(),
        questions: this.questions(),
        brand: this.brandChange(),
        look: this.chosenLook(),
      })
    );
    this.draft.set('');
  }

  /** Sends the task back; without a comment it focuses the empty field instead. */
  protected sendBack(field: HTMLTextAreaElement): void {
    const text = this.draft().trim();
    if (!text) {
      field.focus();
      return;
    }
    this.decided.emit({ taskId: this.task().id, kind: HumanDecisionKind.Correct, comment: text });
    this.draft.set('');
  }

  /** An image that does not load leaves no empty frame (FE-PERF-05). */
  protected hideImage(url: string): void {
    this.brokenImages.update(broken => new Set([...broken, url]));
  }
}
