// What a person decides on a task (thesis 2.4.3: humanDecision in δ): approve a gate, answer the
// agent's questions, waive a check, correct, stop, resume, reopen or leave a note.
import {
  ApprovalGate,
  BRAND_FILES,
  EventType,
  HumanDecisionKind,
  PullRequestState,
  ReportStatus,
  ReturnRecipient,
  TaskState,
  WaitingReason,
  type AgentQuestion,
  BrandFile,
  type BrandChanges,
  type BrandFontOption,
  type BrandFonts,
  type BrandLook,
  findFontOption,
  type HumanDecisionRequest,
  listBrandItems,
  readBrandItemKey,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { listQuestions } from '../runtime/provider.ts';
import {
  CORRECTABLE,
  HumanAbort,
  NEEDS_COMMENT,
  UNPLANNED_DECISIONS,
  WAIVE,
  buildQaFeedbackKey,
  buildQaReviewOnlyKey,
  SENDABLE_BACK,
} from './orchestrator.constants.ts';
import { OrchestratorPart } from './orchestrator-part.ts';
import { readBrandAsChosen } from './brand-variants.ts';
import {
  describeColourDecision,
  describeFontsAnswer,
  describeLookDecision,
  describeOwnFileDecision,
  describeRenameAnswer,
  describeSchemeDecision,
  FONTS_DECISION_ID,
  RENAME_DECISION_ID,
  type ChosenBrand,
} from './brand-decisions.ts';
import type { ApprovedBrand } from '../variables/product-variables-sync.ts';
import { findEnvironmentBlock, isBlockedOnDefects, isBlockedOnReview } from './task-blocks.ts';
import { describeOwnerColourAdaptation } from './brand-colour-review.ts';
import { buildBrandView } from '../reports/approval-view.ts';
import { ACCEPTABLE_STATES, ACCEPTABLE_WHEN_MERGED } from '../domain/state-machine.ts';
import { EnvironmentPhase, ReturnStep, TransitionType } from '../domain/transition-input.ts';
import { composeReturnReport } from './return-report.ts';
import {
  describeSkipped,
  describeSkippedDefects,
  isReportItemId,
  readTaskReport,
} from './task-report.ts';
import {
  readSurfaceColours,
  readThemeColours,
  type HarmonyScheme,
} from '../../../../packages/contracts/src/colour.ts';
import { toBrandLook } from '../variables/brand-look.ts';

/** An answer to one open question, with the question it answers. */
export interface AnsweredQuestion {
  readonly questionId: string;
  readonly question: string;
  readonly answer: string;
}

/** A decision as the parts below need it: the comment trimmed, the answers checked. */
interface Decision {
  readonly kind: HumanDecisionKind;
  readonly comment?: string;
  readonly answers: readonly AnsweredQuestion[];
  readonly brand?: BrandChanges;
  /** skip: report items the person leaves out. */
  readonly findings: readonly string[];
  /** correct: who gets the task back with the report (24.11). */
  readonly recipient: ReturnRecipient;
}

/** The person's comment as a transition takes it: nothing when she wrote none. */
const readComment = ({ comment }: Pick<Decision, 'comment'>): { comment?: string } =>
  comment ? { comment } : {};

/** A merged task sent back or stopped after its merge (design review, QA) may be accepted as it is. */
const isAcceptableMerged = (kind: HumanDecisionKind, task: Task): boolean =>
  kind === HumanDecisionKind.Accept &&
  ACCEPTABLE_WHEN_MERGED.includes(task.state) &&
  task.pr?.state === PullRequestState.Merged;

/** The state a decision needs, when it needs one. */
const REQUIRED_STATE: Readonly<Partial<Record<HumanDecisionKind, (state: TaskState) => boolean>>> =
  {
    [HumanDecisionKind.Resume]: state => state === TaskState.Blocked,
    [HumanDecisionKind.Reopen]: state => state === TaskState.Done,
    [HumanDecisionKind.Correct]: state => CORRECTABLE.has(state),
    [HumanDecisionKind.Approve]: state => state === TaskState.Waiting,
    [HumanDecisionKind.Accept]: state => ACCEPTABLE_STATES.includes(state),
  };
const COLOUR = /^#[0-9a-fA-F]{6}$/;
const BRAND_FILE_PATH = /^frontend\/public\/brand\/[\w.-]+$/;
const CARD_PHOTO_PATH = /^frontend\/public\/samples\/cards\/[\w.-]+$/;
/** How many unticked items the error names. */
const MISSING_SHOWN = 3;
const OWNER_COMMENT = 'Comment of the product owner:';
/** Why a decision that ends the work at hand stopped the run. */
const ENDED_BY = {
  [HumanDecisionKind.Stop]: HumanAbort.Stopped,
  [HumanDecisionKind.Accept]: HumanAbort.Accepted,
} as const;
const WHY_STOPPED = 'Why the task stopped:';

export class HumanDecisions extends OrchestratorPart {
  /** Applies a human decision once: a repeated command with the same id returns the first result (thesis 3.5.1). */
  decide(taskId: string, request: HumanDecisionRequest): Task {
    const key = request.commandId ? `decide:${taskId}:${request.commandId}` : null;
    const applied = key ? this.store.findCommand<Task>(key) : undefined;
    if (applied) return applied;
    const updated = this.applyDecision(this.kernel.requireTask(taskId), request);
    if (key) this.store.saveCommand(key, updated);
    return updated;
  }

  /** The questions a waiting task asks: its own, or those of its run at an approval gate. */
  listOpenQuestions(task: Task): AgentQuestion[] {
    if (task.questions?.length) return [...task.questions];
    const atGate = task.waitingFor === WaitingReason.Approval || (!task.waitingFor && task.gate);
    return atGate ? listQuestions(this.store.findLatestResult(task.id)) : [];
  }

  private applyDecision(task: Task, request: HumanDecisionRequest): Task {
    const comment = this.composeComment(task, request);
    this.assertAllowed(task, request, comment);
    const answers =
      request.kind === HumanDecisionKind.Approve ? this.collectAnswers(task, request) : [];
    if (request.kind === HumanDecisionKind.Approve) this.assertBrandApproved(task, request);
    const findings = request.kind === HumanDecisionKind.Skip ? this.collectFindings(request) : [];
    const decision: Decision = {
      kind: request.kind,
      comment,
      answers,
      brand: request.brand,
      findings,
      recipient: request.recipient ?? ReturnRecipient.Developer,
    };
    this.publishDecision(task, decision);
    if (comment)
      this.store.saveOwnerNote({
        taskId: task.id,
        ts: new Date().toISOString(),
        kind: request.kind,
        state: task.state,
        text: comment,
      });
    const updated = this.runDecision(task, decision);
    this.pipeline.scheduleTasks();
    return updated;
  }

  /** A send back carries one report: her words, her remarks on the code and every open finding. */
  private composeComment(task: Task, request: HumanDecisionRequest): string | undefined {
    const comment = request.comment?.trim() || undefined;
    if (request.kind !== HumanDecisionKind.Correct) return comment;
    const codeComments = request.codeComments ?? [];
    if (!comment && !codeComments.length) return undefined;
    const open = readTaskReport(task, this.store).filter(item => item.status === ReportStatus.Open);
    return composeReturnReport({ comment, codeComments, open });
  }

  /** Who may get the task back now: the developer while it can be corrected; a reviewer or QA when its step can run. */
  listRecipients(task: Task): ReturnRecipient[] {
    const recipients = CORRECTABLE.has(task.state) ? [ReturnRecipient.Developer] : [];
    if (!SENDABLE_BACK.has(task.state) || !this.store.findLatestResult(task.id)) return recipients;
    if (this.parts.reviews.isNeeded(task)) recipients.push(ReturnRecipient.CodeReviewer);
    if (!this.parts.testing.isNeeded(task)) return recipients;
    recipients.push(ReturnRecipient.Qa, ReturnRecipient.QaReviewer);
    if (this.parts.design.isNeeded(task)) recipients.push(ReturnRecipient.Designer);
    return recipients;
  }

  private assertAllowed(
    task: Task,
    request: HumanDecisionRequest,
    comment: string | undefined
  ): void {
    const { kind } = request;
    if (kind === HumanDecisionKind.Pause) throw new Error('pause is not a task decision');
    // A report sent to a reviewer or QA has its own states: sendBack checks them (24.11).
    const toDeveloper =
      (request.recipient ?? ReturnRecipient.Developer) === ReturnRecipient.Developer;
    const allowed = REQUIRED_STATE[kind];
    if (toDeveloper && allowed && !allowed(task.state) && !isAcceptableMerged(kind, task))
      throw new Error(`${kind} is not a task decision in ${task.state}`);
    if (NEEDS_COMMENT.has(kind) && !comment) throw new Error(`${kind} needs a comment`);
  }

  /**
   * The brand card sends what the person ticked: every item of the brand as the card shows it —
   * the designer's with her decisions in place, and her colours and own files — must be among them (run-8 BUG-38). A decision
   * without the list (the API, a test) is not a card's and is not held to it.
   */
  private assertBrandApproved(task: Task, request: HumanDecisionRequest): void {
    const brand = this.readShownBrand(task);
    if (!brand || !request.approvedItems) return;
    const changes = request.brand;
    const ownFiles = new Set<string>(BRAND_FILES.filter(kind => changes?.[kind]));
    const required = listBrandItems({
      brand: buildBrandView(brand),
      ...(changes?.palette ? { palette: changes.palette } : {}),
      ownFiles,
    });
    const ticked = new Set(request.approvedItems);
    const missing = required.filter(item => !ticked.has(item));
    if (missing.length)
      throw new Error(
        `approve every item of the brand first: ${missing.length} not approved (${missing
          .slice(0, MISSING_SHOWN)
          .map(readBrandItemKey)
          .join(', ')})`
      );
  }

  private publishDecision(task: Task, decision: Decision): void {
    this.kernel.publish(EventType.HumanDecision, task, {
      kind: decision.kind,
      comment: decision.comment ?? null,
      answers: decision.answers.length ? decision.answers : null,
      ...(decision.brand ? { brand: decision.brand } : {}),
      ...(decision.findings.length ? { findings: decision.findings } : {}),
      planned: !UNPLANNED_DECISIONS.has(decision.kind),
      fromState: task.state,
    });
  }

  private runDecision(task: Task, decision: Decision): Task {
    const withComment = readComment(decision);
    switch (decision.kind) {
      case HumanDecisionKind.Comment:
        // A note for the next attempt: no state changes, the agent reads it with its feedback.
        this.appendFeedback(task.id, `${OWNER_COMMENT} ${decision.comment}`);
        return task;
      case HumanDecisionKind.Stop:
      case HumanDecisionKind.Accept:
        return this.endWork(task, decision.kind, withComment);
      case HumanDecisionKind.Correct:
        return this.correctOrSendBack(task, decision);
      case HumanDecisionKind.Resume:
        return this.resume(task, decision.comment);
      case HumanDecisionKind.Reopen:
        return this.kernel.apply(
          task,
          { type: TransitionType.Human, kind: HumanDecisionKind.Reopen, ...withComment },
          'human: reopen'
        );
      case HumanDecisionKind.Approve:
        return this.approve(task, decision);
      case HumanDecisionKind.Skip:
        return this.skip(task, decision.findings);
      case HumanDecisionKind.Pause:
        throw new Error('pause is not a task decision');
    }
  }

  /** skip: the ids of report items, at least one, each one the report builds. */
  private collectFindings(request: HumanDecisionRequest): string[] {
    const findings = [...new Set(request.findings ?? [])];
    if (!findings.length) throw new Error('skip needs the findings to skip');
    const unknown = findings.filter(id => !isReportItemId(id));
    if (unknown.length) throw new Error(`not report items: ${unknown.join(', ')}`);
    return findings;
  }

  /**
   * The person leaves findings of the review or QA report out (run-4): the task keeps its state, the
   * next attempt reads what not to change, and the findings never send the task back again.
   */
  private skip(task: Task, findings: readonly string[]): Task {
    const skippedFindings = [...new Set([...(task.skippedFindings ?? []), ...findings])];
    const updated: Task = { ...task, skippedFindings };
    this.store.saveTask(updated);
    const report = readTaskReport(updated, this.store).filter(item => findings.includes(item.id));
    if (report.length) this.appendFeedback(task.id, describeSkipped(report));
    // QA reads its own feedback: its test of a skipped defect changes, or it fails in every run.
    const forQa = describeSkippedDefects(report);
    if (forQa) this.appendFeedback(buildQaFeedbackKey(task.id), forQa);
    return updated;
  }

  /**
   * Ends the work at hand: a stop leaves the task BLOCKED for a person; an acceptance closes merged
   * work as it is, DONE without another QA run (run-11: a QA rerun for a skipped finding was not
   * worth its tokens).
   */
  private endWork(
    task: Task,
    kind: HumanDecisionKind.Stop | HumanDecisionKind.Accept,
    withComment: { comment?: string }
  ): Task {
    this.kernel.active.get(task.id)?.controller.abort(ENDED_BY[kind]);
    return this.kernel.apply(
      task,
      { type: TransitionType.Human, kind, ...withComment },
      `human: ${kind}`
    );
  }

  /** Stops the work in progress and sends the task back with the person's comment. */
  private correct(task: Task, withComment: { comment?: string }): Task {
    this.kernel.active.get(task.id)?.controller.abort(HumanAbort.Corrected);
    return this.kernel.apply(
      this.clearQuestions(task),
      { type: TransitionType.Human, kind: HumanDecisionKind.Correct, ...withComment },
      'human: correct'
    );
  }

  /** The report goes to the developer (a rework) or to a reviewer or QA (24.11). */
  private correctOrSendBack(task: Task, decision: Decision): Task {
    if (decision.recipient !== ReturnRecipient.Developer) return this.sendBack(task, decision);
    return this.correct(task, decision.comment ? { comment: decision.comment } : {});
  }

  /**
   * The report goes to a reviewer or QA instead of the developer (24.11): the same work is reviewed
   * or tested again; every agent of the task reads the report as the owner's note.
   */
  private sendBack(task: Task, decision: Decision): Task {
    const { recipient } = decision;
    if (!this.listRecipients(task).includes(recipient))
      throw new Error(`the task cannot be sent to the ${recipient} in ${task.state}`);
    const result = this.store.findLatestResult(task.id);
    if (!result) throw new Error(`${task.id} has no run to send back`);
    const report = `${OWNER_COMMENT} ${decision.comment ?? ''}`;
    if (recipient === ReturnRecipient.Qa || recipient === ReturnRecipient.QaReviewer)
      this.appendFeedback(buildQaFeedbackKey(task.id), report);
    if (recipient === ReturnRecipient.QaReviewer)
      this.store.saveFeedback(buildQaReviewOnlyKey(task.id), recipient);
    return this.pipeline.sendBack(this.clearQuestions(task), {
      step: recipient === ReturnRecipient.CodeReviewer ? ReturnStep.Review : ReturnStep.Testing,
      result,
      cause: `human: send back to the ${recipient}`,
    });
  }

  /** Every open question of a WAITING task needs an answer before the approval counts. */
  private collectAnswers(task: Task, request: HumanDecisionRequest): AnsweredQuestion[] {
    const questions = this.listOpenQuestions(task);
    const given = new Map(
      (request.answers ?? []).map(answer => [answer.questionId, answer.answer.trim()])
    );
    const missing = questions.filter(question => !given.get(question.id));
    if (missing.length)
      throw new Error(
        `answer every question first: ${missing.map(question => question.id).join(', ')}`
      );
    return questions.map(question => ({
      questionId: question.id,
      question: question.text,
      answer: given.get(question.id) ?? '',
    }));
  }

  /**
   * A blocked task goes on: on the environment, to the same checks or QA; after an invalid review,
   * to the same review; otherwise to a new attempt that reads why it stopped (run-3, cases 13, 15, 16).
   */
  private resume(task: Task, comment: string | undefined): Task {
    const phase = findEnvironmentBlock(task);
    const result = this.store.findLatestResult(task.id);
    if (phase && result) {
      // A note on a QA block is for QA; on a block of the gates, for the executor (run-4, case 36).
      const reader = phase === EnvironmentPhase.Testing ? buildQaFeedbackKey(task.id) : task.id;
      if (comment) this.appendFeedback(reader, `${OWNER_COMMENT} ${comment}`);
      return this.pipeline.continueAfterEnvironment(task, {
        phase,
        result,
        cause: 'human: resume',
      });
    }
    if (isBlockedOnReview(task) && result)
      return this.pipeline.retryReview(task, result, 'human: resume');
    return this.resumeWithNewAttempt(task, comment);
  }

  /** A new attempt reads why the task stopped and the owner's word on it. */
  private resumeWithNewAttempt(task: Task, comment: string | undefined): Task {
    // A word on QA's defects (one is no defect, the expected behaviour is…) reaches QA as well as
    // the executor: else QA keeps its test and reports the same defect again (run-6, F-01).
    if (comment && isBlockedOnDefects(task))
      this.appendFeedback(buildQaFeedbackKey(task.id), `${OWNER_COMMENT} ${comment}`);
    const why = task.blockedReason ? `${WHY_STOPPED} ${task.blockedReason}` : null;
    const feedback = [why, comment ? `${OWNER_COMMENT} ${comment}` : null]
      .filter(Boolean)
      .join('\n\n');
    return this.kernel.apply(
      task,
      {
        type: TransitionType.Human,
        kind: HumanDecisionKind.Resume,
        ...(feedback ? { comment: feedback } : {}),
      },
      'human: resume'
    );
  }

  private approve(task: Task, decision: Decision): Task {
    if (task.waitingFor === WaitingReason.Waiver) return this.decideWaivers(task, decision.answers);
    // What she changed is what differs from the brand the card showed her, read before her new decisions.
    const shown = this.readShownBrand(task);
    this.recordDecisions(task, decision, shown);
    const corrections = [
      describeColourAdaptation(decision.brand, shown),
      describeSchemeChange(decision.brand, shown),
      describeRename(decision.brand, shown),
    ].filter(text => text !== null);
    // The designer gets back her answers and the brand as she approved it, chosen variants
    // included (run-10: a rework for the scheme returned the old logo and left the name open).
    if (corrections.length)
      return this.kernel.apply(
        this.clearQuestions(task),
        {
          type: TransitionType.Human,
          kind: HumanDecisionKind.Correct,
          comment: [
            ...corrections,
            ...describeAnswers(decision.answers),
            ...this.describeBrandToKeep(task),
          ].join('\n\n'),
        },
        'human: brand changed on the card, the designer applies it'
      );
    if (task.waitingFor !== WaitingReason.Answers) {
      this.recordApprovedBrand(task, decision.brand);
      return this.kernel.apply(
        this.clearQuestions(task),
        { type: TransitionType.Human, kind: HumanDecisionKind.Approve },
        'human: approve'
      );
    }
    const text = [
      ...describeAnswers(decision.answers),
      ...(decision.comment ? [decision.comment] : []),
    ].join('\n');
    return this.kernel.apply(
      this.clearQuestions(task),
      { type: TransitionType.Human, kind: HumanDecisionKind.Correct, comment: text },
      'human: answers'
    );
  }

  /**
   * The approved brand becomes the product's variables, whole: the designer's brand with every
   * decision she made on the card in place (variants, name, scheme, colours, look, fonts, files).
   */
  private recordApprovedBrand(task: Task, changes: BrandChanges | undefined): void {
    const brand = this.readBrandAsChosen(task);
    const variables = this.kernel.deps.productVariables;
    if (task.gate !== ApprovalGate.Brand || !brand || !variables) return;
    const fonts = toListFamilies(brand.fonts, this.listFontOptions());
    void variables.recordBrand(toApprovedBrand({ ...brand, fonts }, changes));
  }

  /** The Factory's font list (DEF-DS-08); none in a factory without one (a test's). */
  private listFontOptions(): readonly BrandFontOption[] {
    return this.kernel.deps.fontChoice?.()?.options ?? [];
  }

  /** The designer's last brand with every decision the owner made on the card in place. */
  private readBrandAsChosen(task: Task): ChosenBrand | undefined {
    return readBrandAsChosen(this.store, task.id);
  }

  /** The brand as the card shows it at a brand gate; none at another gate. */
  private readShownBrand(task: Task): ChosenBrand | undefined {
    return task.gate === ApprovalGate.Brand ? this.readBrandAsChosen(task) : undefined;
  }

  /** Answers and brand changes become binding decisions for every later run. */
  private recordDecisions(task: Task, decision: Decision, shown: ChosenBrand | undefined): void {
    const runId = this.store.findLatestResult(task.id)?.runId ?? null;
    const ts = new Date().toISOString();
    const binding = [...decision.answers, ...this.collectBrandDecisions(decision.brand, shown)];
    for (const answer of binding)
      this.store.saveDecision({ taskId: task.id, runId, ts, ...answer });
  }

  /** Per finding: a waived check is recorded, a rejected one sends the task back to fix the code. */
  private decideWaivers(task: Task, answers: readonly AnsweredQuestion[]): Task {
    const waived = answers.filter(answer => WAIVE.test(answer.answer));
    for (const answer of waived) this.saveWaiver(task, answer);
    if (waived.length === answers.length) return this.revalidate(task);
    const rejected = answers
      .filter(answer => !WAIVE.test(answer.answer))
      .map(answer => `${answer.question} → ${answer.answer}`);
    const comment = `The person decided the checks are right; fix the code:\n${rejected.join('\n')}`;
    return this.kernel.apply(
      this.clearQuestions(task),
      { type: TransitionType.Human, kind: HumanDecisionKind.Correct, comment },
      'human: waiver'
    );
  }

  private saveWaiver(task: Task, answer: AnsweredQuestion): void {
    const waiver = (task.questions ?? []).find(
      question => question.id === answer.questionId
    )?.waiver;
    if (!waiver) return;
    this.store.saveWaiver({
      taskId: task.id,
      gate: waiver.gate,
      rule: waiver.rule ?? '*',
      file: waiver.file ?? '*',
      reason: answer.answer,
    });
  }

  /** Every finding waived: the same result goes through the gates again. */
  private revalidate(task: Task): Task {
    const next = this.kernel.apply(
      this.clearQuestions(task),
      { type: TransitionType.Revalidate },
      'human: waiver'
    );
    const result = this.store.findLatestResult(task.id);
    if (result) void this.pipeline.continueValidation(next, result);
    return next;
  }

  /** The brand on the card as she saw it when she approved: what the designer's next result keeps. */
  private describeBrandToKeep(task: Task): string[] {
    const brand = this.readBrandAsChosen(task);
    if (!brand || task.gate !== ApprovalGate.Brand) return [];
    const chosenIcons = (brand.icons ?? [])
      .filter(icon => icon.file?.includes(VARIANTS_FOLDER))
      .map(icon => `${icon.use} → ${icon.file}`);
    return [
      [
        'The brand as the product owner approved it on the card, the variants she chose included. Return it exactly so in brand, these paths as they are (at the approval the Factory puts a chosen file in place of the brand’s own), except where the corrections above change it:',
        `- name: ${brand.name}`,
        `- logo: ${brand.logo}`,
        `- favicon: ${brand.favicon}`,
        `- palette: ${JSON.stringify(brand.palette)}`,
        `- fonts: heading ${brand.fonts.heading}, body ${brand.fonts.body}`,
        ...(brand.harmony?.scheme ? [`- scheme: ${brand.harmony.scheme}`] : []),
        ...(chosenIcons.length ? [`- icons she chose: ${chosenIcons.join('; ')}`] : []),
      ].join('\n'),
    ];
  }

  /** The person's changes to the brand on the card become binding decisions for the theme and every later run. */
  private collectBrandDecisions(
    changes: BrandChanges | undefined,
    shown: ChosenBrand | undefined
  ): AnsweredQuestion[] {
    if (!changes || !shown) return [];
    const files = BRAND_FILES.flatMap(kind =>
      changes[kind] ? [describeOwnFile(kind, changes[kind])] : []
    );
    const cards = changes.cardPhotos?.length ? [describeCardPhotos(changes.cardPhotos)] : [];
    return [
      ...this.collectOwnerChoices(changes, shown),
      ...collectColourDecisions(changes, shown),
      ...files,
      ...cards,
    ];
  }

  /** The name, the scheme, the fonts and the look she chose on the card, when they differ from the card's. */
  private collectOwnerChoices(changes: BrandChanges, shown: ChosenBrand): AnsweredQuestion[] {
    const renamed = findNewName(changes, shown);
    const chosen = findNewScheme(changes, shown);
    const fonts = this.findNewFonts(changes, shown);
    const look = this.findNewLook(changes, shown);
    return [
      ...(renamed ? [describeNewName(renamed.name, renamed.before)] : []),
      ...(chosen ? [describeSchemeDecision(chosen.scheme, chosen.before)] : []),
      ...(fonts ? [describeNewFonts(fonts.fonts, fonts.before)] : []),
      ...(look ? [describeLookDecision(look)] : []),
    ];
  }

  /**
   * The fonts she chose on the card (DEF-DS-08), as the list names them, when they differ from the
   * card's; a family outside the list is refused, as a colour that is no colour is.
   */
  private findNewFonts(
    changes: BrandChanges,
    shown: ChosenBrand
  ): { fonts: BrandFonts; before: BrandFonts } | null {
    if (!changes.fonts) return null;
    const options = this.listFontOptions();
    const fonts = toListFamilies(changes.fonts, options, true);
    const before = toListFamilies(shown.fonts, options);
    const same = fonts.heading === before.heading && fonts.body === before.body;
    return same ? null : { fonts, before };
  }

  /** The look she chose on the card (DEF-UI-04), when it differs from the one the card showed. */
  private findNewLook(changes: BrandChanges, shown: ChosenBrand): BrandLook | null {
    if (!changes.look) return null;
    const look = toBrandLook({ ...changes.look });
    const before = shown.look ?? this.kernel.deps.brandLook?.();
    return before && isSameLook(look, before) ? null : look;
  }

  /** A task leaving WAITING has no open questions any more. */
  private clearQuestions(task: Task): Task {
    if (!task.waitingFor && !task.questions?.length) return task;
    const { waitingFor: _waitingFor, questions: _questions, ...rest } = task;
    const next: Task = { ...rest, waitingFor: null };
    this.store.saveTask(next);
    return next;
  }
}

/**
 * Her colours that differ from the card's, each a decision: one she sets back to the designer's
 * value after she had changed it is a decision too, and the later one wins (final audit).
 */
function collectColourDecisions(changes: BrandChanges, shown: ChosenBrand): AnsweredQuestion[] {
  return Object.entries(changes.palette ?? {})
    .filter(([role, value]) => shown.palette[role]?.toLowerCase() !== value.toLowerCase())
    .map(([role, value]) => {
      if (!COLOUR.test(value)) throw new Error(`colour ${role} must be #rrggbb, got ${value}`);
      return describeColourDecision(role, value, shown.palette[role]);
    });
}

/** Owner's colours that break the brand's contrast or scheme (hers, when she chose one): what the designer adapts. */
function describeColourAdaptation(
  changes: BrandChanges | undefined,
  shown: ChosenBrand | undefined
): string | null {
  if (!changes?.palette || !shown) return null;
  return describeOwnerColourAdaptation(withOwnerScheme(shown, changes.scheme), changes.palette);
}

/** The scheme she chose on the card, when it differs from the card's. */
function findNewScheme(
  changes: BrandChanges | undefined,
  shown: ChosenBrand | undefined
): { scheme: HarmonyScheme; before: string } | null {
  if (!changes?.scheme || !shown) return null;
  const before = shown.harmony?.scheme ?? '';
  return changes.scheme === before ? null : { scheme: changes.scheme, before };
}

/** Another scheme goes back to the designer: the palette follows it, brand.md says why. */
function describeSchemeChange(
  changes: BrandChanges | undefined,
  shown: ChosenBrand | undefined
): string | null {
  const chosen = findNewScheme(changes, shown);
  if (!chosen) return null;
  return [
    `The product owner chose the ${chosen.scheme} scheme for the palette on the brand card (it was ${chosen.before}).`,
    'Set brand.harmony.scheme to it, keep every colour she changed, and move the other colours into it; the accent never takes the danger colour’s hue.',
    'In docs/brand/brand.md, say why the roles now sit where they do, by role names (primary, accent …): no colour value, the Factory writes the colours into product.variables.yaml at the approval.',
  ].join(' ');
}

/** The new name she wrote on the brand card, when it differs from the card's. */
function findNewName(
  changes: BrandChanges | undefined,
  shown: ChosenBrand | undefined
): { name: string; before: string } | null {
  const name = changes?.name?.trim();
  if (!name || !shown) return null;
  return name === shown.name ? null : { name, before: shown.name };
}

/** A new name goes back to the designer: it lives in brand.name (identity.name once approved) and maybe the logo. */
function describeRename(
  changes: BrandChanges | undefined,
  shown: ChosenBrand | undefined
): string | null {
  const renamed = findNewName(changes, shown);
  if (!renamed) return null;
  return [
    `The product owner renamed the product on the brand card: "${renamed.name}" (it was "${renamed.before}").`,
    'Write it as brand.name: at the approval the Factory writes it into product.variables.yaml → identity.name, its one home, and every screen reads it from there. Never spell it in docs/brand/brand.md or another file.',
    'Keep everything else she approved as it is. Do not redraw the logo she chose: if it still shows the old name, say so in a question.',
  ].join(' ');
}

/** Two looks with the same corners, blur and labels. */
const isSameLook = (look: BrandLook, other: BrandLook): boolean =>
  look.corners === other.corners &&
  look.backdropBlurPx === other.backdropBlurPx &&
  look.fieldLabels === other.fieldLabels;

/** Where the designer draws the variants the owner asks for on the brand card. */
const VARIANTS_FOLDER = '/brand/variants/';

/** The whole brand as she approved it: the designer's, with what she changed on the card. */
function toApprovedBrand(brand: ChosenBrand, changes: BrandChanges | undefined): ApprovedBrand {
  const palette = { ...brand.palette, ...(changes?.palette ?? {}) };
  const surfaces = brand.surfaces ?? [];
  return {
    name: changes?.name ?? brand.name,
    palette,
    fonts: brand.fonts,
    themeColours: readThemeColours(palette, surfaces),
    // A list the brand does not give is left as the variables hold it, never emptied (A14).
    ...(brand.surfaces ? { surfaces: readSurfaceColours(palette, brand.surfaces) } : {}),
    ...readLook(brand, changes),
    ...readScheme(brand, changes),
    ...readBrandFiles(brand, changes),
  };
}

/** The logo, the favicon, the icons and the photos: a file she uploaded on the card wins. */
function readBrandFiles(
  brand: ChosenBrand,
  changes: BrandChanges | undefined
): Pick<ApprovedBrand, 'logo' | 'favicon' | 'icons' | 'photos'> {
  const { icons, photos } = brand;
  return {
    logo: changes?.[BrandFile.Logo] ?? brand.logo,
    favicon: changes?.[BrandFile.Favicon] ?? brand.favicon,
    ...(icons ? { icons } : {}),
    ...(photos
      ? {
          photos: photos.map(photo => ({
            ...photo,
            file: readUploadedPhoto(changes, photo.use) ?? photo.file,
          })),
        }
      : {}),
  };
}

/** Her look, as the variables may hold it (a value outside its list is not written); none when she chose none. */
function readLook(brand: ChosenBrand, changes: BrandChanges | undefined): { look?: BrandLook } {
  const look = changes?.look ?? brand.look;
  return look ? { look: toBrandLook({ ...look }) } : {};
}

/** The scheme she chose on the card, else the designer's. */
function readScheme(brand: ChosenBrand, changes: BrandChanges | undefined): { scheme?: string } {
  const scheme = changes?.scheme ?? brand.harmony?.scheme;
  return scheme ? { scheme } : {};
}

/** A photo she uploaded on the card for one slot, when she did. */
function readUploadedPhoto(changes: BrandChanges | undefined, use: string): string | undefined {
  const file = BRAND_FILES.find(other => other === use);
  return file ? changes?.[file] : undefined;
}

/** Her answers to the agent's questions, as the agent reads them back. */
function describeAnswers(answers: readonly AnsweredQuestion[]): string[] {
  if (!answers.length) return [];
  return [
    [
      'Answers of the product owner (binding decisions):',
      ...answers.map(answer => `- ${answer.questionId} ${answer.question}\n  → ${answer.answer}`),
    ].join('\n'),
  ];
}

/** The brand on the card checked against the scheme she chose, when she chose one. */
function withOwnerScheme(brand: ChosenBrand, scheme: HarmonyScheme | undefined): ChosenBrand {
  return scheme ? { ...brand, harmony: { ...brand.harmony, scheme } } : brand;
}

function describeNewName(name: string, before: string): AnsweredQuestion {
  return {
    questionId: RENAME_DECISION_ID,
    question: "The product's name",
    answer: describeRenameAnswer(name, before),
  };
}

function describeNewFonts(fonts: BrandFonts, before: BrandFonts): AnsweredQuestion {
  return {
    questionId: FONTS_DECISION_ID,
    question: "The brand's heading and body fonts",
    answer: describeFontsAnswer(fonts, before),
  };
}

/** A font value as the list writes its family (`Montserrat, system-ui` → `Montserrat`); as it is without a list. */
function toListFamily(value: string, options: readonly BrandFontOption[], strict: boolean): string {
  if (!options.length) return value.trim();
  const option = findFontOption(options, value);
  if (option) return option.family;
  if (strict) throw new Error(`a font must be a family of the Factory's font list, got ${value}`);
  return value.trim();
}

/** Both fonts by their families; `strict` refuses one outside the list (the owner's choice). */
const toListFamilies = (
  fonts: BrandFonts,
  options: readonly BrandFontOption[],
  strict = false
): BrandFonts => ({
  heading: toListFamily(fonts.heading, options, strict),
  body: toListFamily(fonts.body, options, strict),
});

function describeOwnFile(kind: BrandFile, path: string): AnsweredQuestion {
  if (!BRAND_FILE_PATH.test(path))
    throw new Error(`${kind} must be a file in frontend/public/brand/`);
  return describeOwnFileDecision(kind, path);
}

/** The owner's photos of the home page's cards: the contract's example and the mocks show them. */
function describeCardPhotos(paths: readonly string[]): AnsweredQuestion {
  const wrong = paths.find(path => !CARD_PHOTO_PATH.test(path));
  if (wrong)
    throw new Error(`a card photo must be a file in frontend/public/samples/cards/, got ${wrong}`);
  return {
    questionId: 'BRAND-card-photos',
    question: "Photos of the home page's cards",
    answer: `${paths.join(', ')}, provided by the product owner; the contract's example and the mocks of the cards use them, served from /samples/cards/`,
  };
}
