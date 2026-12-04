// Design review (run-6): the designer owns how the screens look, so after a frontend task is
// merged and before QA spends its budget, the Factory photographs the screens the task changed
// (each theme of the brand, a phone and a desktop width), measures every visible text's contrast,
// and the designer judges the shots against the brand and the screen's design. Findings send the
// task back to the frontend like a code review's; a text below its contrast never passes. A finding
// on the design's own files (the brand, a mockup) goes to the designer, and the task waits for it.
import {
  AgentRole,
  ApprovalGate,
  RunPurpose,
  TaskState,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { ThemeMode } from '../../../../packages/contracts/src/colour.ts';
import type {
  AgentResult,
  DesignAudit,
  PageContrastFinding,
  ScreenRef,
} from '../runtime/provider.ts';
import { buildReviewFeedback } from '../quality/consistency-gates.ts';
import { findDesignFix, groupDesignFindings } from './design-fixes.ts';
import { DESIGN_SYSTEM_BUILD_KIND } from '../quality/consistency/backlog-gates.ts';
import { OrchestratorPart, type TaskRunRef } from './orchestrator-part.ts';
import type { ReviewOutcome } from './review-step.ts';
import { EnvironmentPhase, TransitionType } from '../domain/transition-input.ts';
import { PROVIDER_LIMIT } from './orchestrator.constants.ts';
import { findMissingComponents, isTemplateFile } from './mockup-parity.ts';

/** The approved design system and the screens' mockups, as main has them. */
const COMPONENTS_FILE = 'frontend/public/mockups/components.html';
const MOCKUPS_FOLDER = 'frontend/public/mockups';
/** Where the shell and the design system's own components live on main. */
const SHARED_TEMPLATE_FOLDERS = ['frontend/src/app/core/layout', 'frontend/src/app/shared/ui'];

/** What the design review decided for QA: go on, or the task left IN_TEST (rework, block, stop). */
export enum DesignReviewOutcome {
  Passed = 'passed',
  Stopped = 'stopped',
}

const DESIGN_RULE = 'DESIGN-CONTRAST';
/** Where the Factory remembers that a task's screens passed their design review. */
const buildDesignPassedKey = (taskId: string): string => `${taskId}:design-passed`;
const DESIGN_PASSED = 'passed';
/** Files that change what a person sees: templates, styles, the theme, the brand's pictures. */
const LOOK_FILE = /\.(html|css|scss|svg)$|\/core\/theme\/|\/public\//;

/**
 * The designer's page of every component: a design system build is photographed beside it, so the
 * review compares the built gallery with the approved templates component by component.
 */
const COMPONENTS_MOCKUP: ScreenRef = {
  name: 'components-mockup',
  path: '/mockups/components.html',
};

const isDesignSystemBuild = (task: Task): boolean =>
  [task.kind, ...(task.additionalKinds ?? [])].includes(DESIGN_SYSTEM_BUILD_KIND);

const describeContrast = (finding: PageContrastFinding): string =>
  `[${DESIGN_RULE}] ${finding.screen} (${finding.theme}, ${finding.width}px): "${finding.text}" ${finding.foreground} on ${finding.background} reads at ${finding.ratio}:1, needs ${finding.required}:1 — take the colours of the surface it lies on (brand surfaces, on-<surface>); a colour the brand lacks is a brand change`;

export class DesignReviewStep extends OrchestratorPart {
  /**
   * A frontend task that reports the screens it changed, in a project with a designer — unless the
   * designer approved them already and the latest run changed no template or style (a fix of a
   * QA defect in a service): the look is the same, so is the verdict.
   */
  isNeeded(task: Task): boolean {
    if (task.role !== AgentRole.FrontendAgent || !this.deps.quality[AgentRole.Designer])
      return false;
    if (!this.findScreens(task)?.length) return false;
    return !this.hasApprovedDesign(task) || this.changedTheLook(task);
  }

  /** The last design review of the task passed: the designer approved and nothing read too faint. */
  private hasApprovedDesign(task: Task): boolean {
    return this.store.readFeedback(buildDesignPassedKey(task.id)) === DESIGN_PASSED;
  }

  /** Whether the latest run touched what a person sees: a template, a style or the theme. */
  private changedTheLook(task: Task): boolean {
    const latest = this.store.findLatestResult(task.id);
    return (latest?.changedFiles ?? []).some(file => LOOK_FILE.test(file.path));
  }

  /** Photographs and measures the task's screens, then the designer reviews them. */
  async reviewDesign(task: Task, run: TaskRunRef): Promise<DesignReviewOutcome> {
    const result = this.store.findLatestResult(task.id);
    if (!result) return DesignReviewOutcome.Passed;
    // A person who accepted the task meanwhile ended it: nothing to photograph (run-11, O-01).
    if (this.kernel.requireTask(task.id).state !== TaskState.InTest)
      return DesignReviewOutcome.Stopped;
    // What a script can compare, the reviewer gets first, so it names every difference at once (25.11).
    const unusedComponents = this.findMissingComponents(task);
    const pages = await this.auditPages(task, run, this.listAuditedScreens(task));
    const audit = pages && unusedComponents.length ? { ...pages, unusedComponents } : pages;
    const verdict = await this.parts.reviews.reviewRun({
      task,
      subject: task,
      reviewed: result,
      runId: run.runId,
      signal: run.signal,
      workspace: null,
      purpose: RunPurpose.DesignReview,
      reviewer: AgentRole.Designer,
      ...(audit ? { designAudit: audit } : {}),
    });
    const current = this.kernel.requireTask(task.id);
    if (!verdict || current.state !== TaskState.InTest) return DesignReviewOutcome.Stopped;
    return this.judge(current, verdict, audit);
  }

  /** The designer's verdict; a text measured below its contrast never passes. */
  private judge(
    task: Task,
    verdict: ReviewOutcome,
    audit: DesignAudit | null
  ): DesignReviewOutcome {
    if (verdict.error) return this.stopOnError(task, verdict.error);
    const contrast = (audit?.contrast ?? []).map(describeContrast);
    if (verdict.approved && !contrast.length) {
      this.store.saveFeedback(buildDesignPassedKey(task.id), DESIGN_PASSED);
      return DesignReviewOutcome.Passed;
    }
    this.store.saveFeedback(buildDesignPassedKey(task.id), null);
    this.returnFindings(task, verdict, contrast);
    return DesignReviewOutcome.Stopped;
  }

  /**
   * Findings on the design's own files go to the designer first, and the task waits for the fix
   * with the rest as feedback; otherwise everything goes back to the frontend.
   */
  private returnFindings(task: Task, verdict: ReviewOutcome, contrast: readonly string[]): void {
    const review = verdict.approved ? undefined : verdict.review;
    const fixes = groupDesignFindings(review?.findings ?? []);
    if (!review || !fixes.size) {
      const reasons = [verdict.reason, ...contrast].filter(Boolean).join('\n');
      this.sendBack(task, reasons, verdict.followUp === true && !verdict.approved);
      return;
    }
    const own = review.findings.filter(finding => !findDesignFix(finding.file));
    const ownFeedback = own.length
      ? buildReviewFeedback({ review: { ...review, findings: own } })
      : '';
    const reason = ['Design review:', ownFeedback, ...contrast].filter(Boolean).join('\n');
    this.parts.backlog.routeDesignFixes(task, fixes, reason);
  }

  /**
   * The designer's findings and the measured contrast go back to the frontend (REWORK); a round
   * that repeats no finding of the previous review spends no rework.
   */
  private sendBack(task: Task, reasons: string, followUp: boolean): void {
    const reason = `Design review:\n${reasons}`;
    const next = this.kernel.apply(
      task,
      { type: TransitionType.DesignReviewResult, reason, ...(followUp ? { followUp } : {}) },
      followUp ? 'design review: follow-up' : 'design review'
    );
    if (next.state === TaskState.Rework) this.store.saveFeedback(next.id, reason);
  }

  /**
   * A screen design is photographed and measured before the owner sees it, and the approval card
   * shows the screens. A text too faint on a mockup is the design's own defect: the mockup goes back
   * to the designer before the owner and the frontend see it, so the frontend builds only mockups
   * that read (owner, 25.11: the mockups are validated first, then frozen for the frontend).
   * Returns the texts too faint, each described for the designer.
   */
  async auditMockups(
    task: Task,
    run: TaskRunRef & { readonly result: AgentResult }
  ): Promise<string[]> {
    const mockups = run.result.screenDesign?.mockups ?? [];
    if (!mockups.length) return [];
    const audit = await this.auditPages(task, run, mockups);
    if (!audit) return [];
    this.store.saveResult({ ...run.result, mockupAudit: audit });
    return audit.contrast.map(describeContrast);
  }

  /**
   * Components of the design system the approved mockups of the task's screens use and the task's
   * own templates do not (mockup-parity); none when main has no design system or no such mockup.
   */
  private findMissingComponents(task: Task): string[] {
    const worktrees = this.deps.worktrees;
    const components = worktrees?.readMainFile(COMPONENTS_FILE);
    if (!worktrees || !components) return [];
    const screens = (this.findScreens(task) ?? []).flatMap(screen => {
      const mockup = worktrees.readMainFile(`${MOCKUPS_FOLDER}/${screen.name}.html`);
      return mockup ? [{ name: screen.name, mockup }] : [];
    });
    if (!screens.length) return [];
    const paths = new Set(
      this.store
        .listResults(task.id)
        .flatMap(result => result.changedFiles.map(file => file.path))
        .filter(isTemplateFile)
    );
    // The shell and the shared components draw the rest of a page (the header, a field's parts).
    const shared = worktrees.listMainFiles(SHARED_TEMPLATE_FOLDERS).filter(isTemplateFile);
    const templates = [...new Set([...paths, ...shared])].flatMap(path => {
      const text = worktrees.readMainFile(path);
      return text === null ? [] : [{ path, text }];
    });
    return findMissingComponents({ components, screens, templates });
  }

  /** The screens to photograph: the task's own, and for a design system build the approved templates too. */
  private listAuditedScreens(task: Task): ScreenRef[] {
    const screens = this.findScreens(task) ?? [];
    return isDesignSystemBuild(task) ? [...screens, COMPONENTS_MOCKUP] : [...screens];
  }

  /** The screens the task's own runs reported, latest first. */
  private findScreens(task: Task): AgentResult['screens'] {
    return this.store
      .listResults(task.id)
      .filter(result => !result.review)
      .map(result => result.screens)
      .reverse()
      .find(screens => screens?.length);
  }

  /** The themes the approved brand gives surfaces for; light when it names none. */
  private listThemes(): string[] {
    const brandTask = this.store
      .listTasks(this.deps.projectId)
      .find(other => other.role === AgentRole.Designer && other.gate === ApprovalGate.Brand);
    const surfaces = brandTask ? this.store.findLatestResult(brandTask.id)?.brand?.surfaces : null;
    const themes = [...new Set((surfaces ?? []).map(surface => surface.theme))];
    return themes.length ? themes : [ThemeMode.Light];
  }

  /** Null without a browser (fake runs, no Product preview): the designer reviews the code alone. */
  private async auditPages(
    task: Task,
    run: TaskRunRef,
    screens: NonNullable<AgentResult['screens']>
  ): Promise<DesignAudit | null> {
    const audit = this.deps.product?.auditPages;
    if (!audit) return null;
    try {
      return await audit({ taskId: task.id, runId: run.runId, screens, themes: this.listThemes() });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { shots: [], contrast: [], errors: [`the page audit failed: ${message}`] };
    }
  }

  /** An invalid design review blocks like an invalid code review; a provider limit waits for Start. */
  private stopOnError(task: Task, error: string): DesignReviewOutcome {
    if (PROVIDER_LIMIT.test(error)) {
      this.parts.scheduler.pauseOnProviderLimit(error);
      this.kernel.apply(
        task,
        { type: TransitionType.EnvironmentFailed, phase: EnvironmentPhase.Testing, reason: error },
        'environment'
      );
    } else
      this.kernel.apply(task, { type: TransitionType.DesignReviewResult, error }, 'design review');
    return DesignReviewOutcome.Stopped;
  }
}
