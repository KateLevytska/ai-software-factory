// What a gate says about a run: pass or fail, one line of detail, and the findings behind it.
import { GateOutcome } from '../../../../../packages/contracts/src/index.ts';

export { GateOutcome };

export interface GateVerdict {
  readonly outcome: GateOutcome;
  readonly detail: string;
  /** Machine-readable findings for the report (file, rule, message …). */
  readonly findings?: readonly Record<string, unknown>[];
}

/** How many problems one line of detail lists before it says how many more there are. */
const PREVIEW_SIZE = 5;

export const passGate = (detail: string): GateVerdict => ({ outcome: GateOutcome.Pass, detail });

export const failGate = (
  detail: string,
  findings?: readonly Record<string, unknown>[]
): GateVerdict => ({
  outcome: GateOutcome.Fail,
  detail,
  ...(findings?.length ? { findings } : {}),
});

/** The first problems in one line, and how many more there are. */
export function summarizeItems(items: readonly string[], max = PREVIEW_SIZE): string {
  const more = items.length > max ? `; … +${items.length - max} more` : '';
  return items.slice(0, max).join('; ') + more;
}

/** A failing verdict that lists its problems as findings. */
export const failProblems = (problems: readonly string[]): GateVerdict =>
  failGate(
    summarizeItems(problems),
    problems.map(message => ({ message }))
  );

/** A failing verdict that lists its problems, or the passing one when there are none. */
export function judgeProblems(problems: readonly string[], passDetail: () => string): GateVerdict {
  return problems.length ? failProblems(problems) : passGate(passDetail());
}

/** A repository path with forward slashes and without a leading `./`. */
export const normalizePath = (path: string): string =>
  path.replace(/\\/g, '/').replace(/^\.\//, '');

/** A root as a path prefix: `frontend` → `frontend/`. */
export const toPrefix = (root: string): string => `${normalizePath(root).replace(/\/$/, '')}/`;
