// review-agent: each finding points at a changed file and an existing rule, and the verdict
// follows the severities. Reviewers judge how the change is built (conventions, rules,
// architecture); QA verifies what it does.
import { ReportSource } from '../../../../../packages/contracts/src/index.ts';
import { FindingSeverity, ReviewVerdict } from '../../runtime/agent-values.ts';
import type { AgentResult, ReviewSubject } from '../../runtime/provider.ts';
import { failProblems, judgeProblems, type GateVerdict } from '../gates/verdict.ts';

type Review = NonNullable<AgentResult['review']>;
type Finding = Review['findings'][number];

const isSerious = (finding: Finding): boolean => finding.severity !== FindingSeverity.Minor;
/** A design review's screenshot named as the file of a finding (run-11: `register-light-1280.png`). */
const SCREENSHOT = /\.(?:png|jpe?g|webp)$/i;

class ReviewEvidenceCheck {
  private readonly subject: ReviewSubject;
  private readonly ruleIds: ReadonlySet<string>;
  private readonly acIds: ReadonlySet<string>;
  private readonly files: ReadonlySet<string>;

  constructor(subject: ReviewSubject, ruleIds: ReadonlySet<string>) {
    this.subject = subject;
    this.ruleIds = ruleIds;
    const tasks = [subject.task, ...(subject.related ?? [])];
    this.acIds = new Set(tasks.flatMap(task => task.acceptanceCriteria.map(ac => ac.id)));
    this.files = new Set([
      ...(subject.files ?? []),
      ...subject.result.changedFiles.map(file => file.path),
    ]);
  }

  check(review: Review): string[] {
    // `checked` lists the criteria whose implementation the reviewer read; none is required.
    return [
      ...review.checked
        .filter(acId => !this.acIds.has(acId))
        .map(acId => `${acId}: not an AC of ${this.subject.task.id}`),
      ...review.findings.flatMap((finding, index) =>
        this.checkFinding(finding, `finding ${index + 1}`)
      ),
      ...checkVerdict(review),
    ];
  }

  /**
   * A finding's line is a line number. A line the task's diff shows is pinned there in the console
   * (24.11); another line of a changed file is a finding of the file, not a broken review (run-12:
   * B-05, B-08 and F-03 were blocked for a line next to the change, and nobody judged the work).
   */
  private checkLine(finding: Finding, ref: string): string[] {
    if (finding.line === undefined) return [];
    return Number.isInteger(finding.line) && finding.line >= 1
      ? []
      : [`${ref}: line ${finding.line} is not a line number`];
  }

  /** A finding lies in a file of the work (or, for a design review, of the approved design). */
  private checkFile(file: string, ref: string): string[] {
    if (SCREENSHOT.test(file))
      return [
        `${ref}: ${file} is a screenshot, not a file: name the file to change — the frontend's template or styles, or the design's own file (a mockup, components.html, the brand), whose defect goes to the designer`,
      ];
    return this.files.has(file) ? [] : [`${ref}: ${file} is not a file of the reviewed task`];
  }

  private checkFinding(finding: Finding, ref: string): string[] {
    const foreignAc = finding.acId && !this.acIds.has(finding.acId);
    return [
      ...this.checkFile(finding.file, ref),
      ...(this.ruleIds.has(finding.rule)
        ? []
        : [`${ref}: ${finding.rule} is not a convention or domain rule`]),
      ...(foreignAc ? [`${ref}: ${finding.acId} is not an AC of ${this.subject.task.id}`] : []),
      ...this.checkLine(finding, ref),
      ...(finding.message.trim() ? [] : [`${ref}: empty message`]),
    ];
  }
}

/** The verdict follows the severities: no approval over a serious finding, no rework without one. */
function checkVerdict(review: Review): string[] {
  const serious = review.findings.filter(isSerious).length;
  if (review.verdict === ReviewVerdict.Approve && serious)
    return [`approve with ${serious} blocking or major finding(s)`];
  if (review.verdict === ReviewVerdict.RequestChanges && !serious)
    return ['request_changes without a blocking or major finding'];
  return [];
}

export function reviewEvidenceGate(
  result: Pick<AgentResult, 'review'>,
  subject: ReviewSubject | undefined,
  ruleIds: ReadonlySet<string>
): GateVerdict {
  const review = result.review;
  if (!review) return failProblems(['the result has no review']);
  if (!subject) return failProblems(['nothing to review: the reviewed run is missing']);
  const problems = new ReviewEvidenceCheck(subject, ruleIds).check(review);
  return judgeProblems(
    problems,
    () =>
      `${review.verdict} · ${review.findings.length} finding(s) · ${review.checked.length} AC checked`
  );
}

/** How the parts of a report item id are joined: `review|BE-CQ-05|backend/src/…`. */
export const REPORT_ID_SEPARATOR = '|';

/** A review finding keeps its id across rounds: its rule in its file. */
export const buildFindingId = (finding: Pick<Finding, 'rule' | 'file'>): string =>
  [ReportSource.Review, finding.rule, finding.file].join(REPORT_ID_SEPARATOR);

/** What the executor reads before the minor findings: they never stop the task (run-4, case 46). */
export const MINOR_FEEDBACK_HEADING =
  'Minor (optional: fix one when you touch that code anyway, and list what you fixed in `fixed`):';

const formatFinding = (finding: Finding): string =>
  `[${buildFindingId(finding)}] review ${finding.severity} ${finding.rule}${finding.acId ? ` ${finding.acId}` : ''} ${finding.file}: ${finding.message}`;

/**
 * The reviewer's findings as REWORK feedback for the executor: the serious ones to fix, then the
 * minor ones as an option. Each starts with its id, which the executor names in `fixed`.
 */
export function buildReviewFeedback(result: Pick<AgentResult, 'review'>): string {
  const findings = result.review?.findings ?? [];
  const serious = findings.filter(isSerious).map(formatFinding);
  const minor = findings.filter(finding => !isSerious(finding)).map(formatFinding);
  return [...serious, ...(minor.length ? [MINOR_FEEDBACK_HEADING, ...minor] : [])].join('\n');
}
