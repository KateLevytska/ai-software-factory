// The approval card of a task that waits for a person (thesis 2.5.3): what is decided, the
// facts behind it, the open questions and the brand to review.
import {
  ApprovalGate,
  WaitingReason,
  type AgentQuestion,
  type ApprovalView,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import type { AgentResult, Brand, ScreenRef } from '../runtime/provider.ts';
import { listQuestions } from '../runtime/provider.ts';
import { buildApprovalFacts } from './approval-facts.ts';

/** What a person decides at each gate, and when an agent asks or reports a wrong check. */
const DECISION: Readonly<
  Record<ApprovalGate | WaitingReason.Answers | WaitingReason.Waiver, string>
> = {
  [ApprovalGate.ProductSpec]:
    'What the product does and for whom. The architect designs exactly this, so a gap here becomes a gap in the product.',
  [ApprovalGate.ApiContract]:
    'How frontend and backend talk: the operations, the errors a user can see and what the database guarantees. Both build against it in parallel; changing it later is expensive.',
  [ApprovalGate.Backlog]:
    'The plan of work. After approval the tasks are created and the agents start writing code in this order.',
  [ApprovalGate.Theme]:
    'How the product looks: colours, fonts and the layout every page uses. Open Product preview to see it.',
  [ApprovalGate.Brand]:
    'The identity of the product: logo, favicon, palette and fonts. The theme is built on it.',
  [ApprovalGate.ScreenDesign]:
    "How these screens will look: the designer's mockups on the product's theme. The frontend builds exactly this. Approve, or send it back with what to change — the designer redraws and brings it back.",
  [WaitingReason.Answers]:
    'The agent stopped to ask instead of deciding a product question itself. Your answers become binding decisions for every later run.',
  [WaitingReason.Waiver]:
    'The agent says a check is wrong for this change. Decide per finding: waive it (the check is at fault) or send the task back to fix the code.',
};
const DEFAULT_DECISION = 'Approve the result of this task.';
/** The prototype's entry and the design system (skill screen-design). */
const PROTOTYPE_PAGES: readonly ScreenRef[] = [
  { name: 'index', path: '/mockups/index.html' },
  { name: 'components', path: '/mockups/components.html' },
];
/** Where the designer's files live in the product repository. */
const BRAND_FOLDER = 'frontend/public/brand';

/** The designer reports a file name or a repository path; the card needs the path. */
const resolveBrandPath = (file: string): string =>
  file.includes('/') ? file : `${BRAND_FOLDER}/${file}`;

function describeDecision(task: Task, waitingFor: WaitingReason | null): string {
  if (waitingFor === WaitingReason.Answers || waitingFor === WaitingReason.Waiver)
    return DECISION[waitingFor];
  return task.gate ? DECISION[task.gate] : DEFAULT_DECISION;
}

/** The questions to answer: the task's own, or those of the run at an approval gate. */
function collectQuestions(
  task: Task,
  waitingFor: WaitingReason | null,
  result: AgentResult | undefined
): AgentQuestion[] {
  if (task.questions?.length) return [...task.questions];
  return waitingFor === WaitingReason.Approval ? listQuestions(result) : [];
}

export function buildBrandView(brand: Brand): NonNullable<ApprovalView['brand']> {
  return {
    name: brand.name,
    palette: { ...brand.palette },
    fonts: { ...brand.fonts },
    logo: resolveBrandPath(brand.logo),
    favicon: resolveBrandPath(brand.favicon),
    ...(brand.icons?.length ? { icons: brand.icons.map(icon => ({ ...icon })) } : {}),
    ...(brand.photos?.length
      ? { photos: brand.photos.map(photo => ({ ...photo, file: resolveBrandPath(photo.file) })) }
      : {}),
    ...(brand.surfaces?.length ? { surfaces: brand.surfaces } : {}),
    ...(brand.harmony ? { harmony: brand.harmony } : {}),
  };
}

export function buildApprovalView(task: Task, result: AgentResult | undefined): ApprovalView {
  const waitingFor = task.waitingFor ?? (task.gate ? WaitingReason.Approval : null);
  return {
    taskId: task.id,
    gate: task.gate,
    waitingFor,
    summary: summarize(task, result),
    decision: describeDecision(task, waitingFor),
    facts: buildApprovalFacts(task, result),
    questions: collectQuestions(task, waitingFor, result),
    files: listChangedFiles(result),
    pr: task.pr ?? null,
    ...(result?.brand ? { brand: buildBrandView(result.brand) } : {}),
    ...(result?.screenDesign?.mockups?.length
      ? { mockups: listPrototypePages(result.screenDesign.mockups) }
      : {}),
  };
}

/**
 * The task's screens, then the whole prototype: its entry (every screen of the product) and the
 * design system, so the owner clicks through all of it, not only this task's pages.
 */
const listPrototypePages = (mockups: readonly ScreenRef[]): ScreenRef[] => {
  const own = mockups.map(({ name, path }) => ({ name, path }));
  const paths = new Set(own.map(page => page.path));
  return [...own, ...PROTOTYPE_PAGES.filter(page => !paths.has(page.path))];
};

/** The run's files, and the screenshots of a screen design's mockups for the card to show. */
const listChangedFiles = (result: AgentResult | undefined): string[] => [
  ...(result?.changedFiles ?? []).map(file => file.path),
  ...(result?.mockupAudit?.shots ?? []).map(shot => shot.file),
];

/** What the card says the agent did: its summary, why the task stopped, or what it is. */
const summarize = (task: Task, result: AgentResult | undefined): string =>
  result?.summary ?? task.blockedReason ?? task.description ?? '';
