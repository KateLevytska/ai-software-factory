import { formatRepoPaths } from './format-repo-paths.util';

/** A blocked task in plain words: what happened and what the person can do about it. */
export interface BlockedAdvice {
  readonly what: string;
  readonly advice: string;
  /** The technical reason, for the details. */
  readonly detail: string;
  /** What the agent itself said about why it stopped, shown in full; null when it said nothing. */
  readonly explanation: string | null;
}

const CASES: readonly (readonly [RegExp, string, string])[] = [
  [
    /^environment \((checks|testing)\): /,
    "The factory's environment failed, not the agent's code. The factory repaired what it could; no rework was spent.",
    'Do only what the reason below asks of you (for example start Docker Desktop, or stop a program on a port). Then resume: the factory runs the same checks again without a new agent run. Tasks like this also continue by themselves the next time the factory starts.',
  ],
  [
    /^the agent stopped: /,
    'The agent stopped and says why.',
    'Read what it says. When something outside its files must change (a protected config, the database, a missing decision), fix it or answer in the comment, then resume.',
  ],
  [
    /^quality gates still failing after (\d+)/,
    'The agent did not pass its automatic checks, also after the automatic reworks.',
    'Read the failing check below. Tell the agent what to do differently, then resume: without a comment it will most likely repeat the same attempt. If the check itself is wrong, say so in the comment.',
  ],
  [
    /^review still requests changes/,
    'The reviewer still asks for changes after the automatic reworks.',
    'Read the findings below. Tell the agent how to resolve them, or that a finding does not apply, then resume.',
  ],
  [
    /^QA still finds defects/,
    'QA still finds defects on the running product after the automatic reworks.',
    'Read the failing tests below. Tell the agent what the expected behaviour is, then resume.',
  ],
  [
    /^design review still finds differences/,
    'The designer still finds differences between the screens and their design after the automatic reworks.',
    "Read the findings below. Tell the agent how to resolve them, or that a finding lies in the design itself (then it is the designer's: a brand change or a design fix), then resume.",
  ],
  [
    /^the approved design still needs changes/,
    'The design review keeps finding defects in the approved design itself, also after the designer fixed it.',
    'Look at the screens and the mockup together: decide what the design should be and say so in a comment to the designer, then resume.',
  ],
  [
    /^QA could not verify|product is not running/,
    'QA could not test the task on the running product.',
    'Open Product preview: both servers must be running. Start them, then resume.',
  ],
  [
    /^handed back|^handback to/,
    'The agent needs another role to act first and has already asked more than once.',
    'Read what it asks for. Either answer it in the comment and resume, or change the specification or the contract through their own tasks.',
  ],
  [
    /^review agent output invalid|output invalid/,
    'The reviewer returned a review the factory could not use.',
    'Resume to run the review again.',
  ],
  [
    /run budget/,
    'The run reached its cost limit.',
    'Resume to give it another run, or split the task.',
  ],
  [
    /^stopped/,
    'You stopped this task.',
    'Resume when it should go on; a comment tells the agent what to change.',
  ],
  [
    /worktree|merge conflict/,
    'The task could not be merged with the work of other tasks.',
    'Resume: the agent starts again from the current main and resolves the conflict.',
  ],
];

/** The agent's own words inside a reason: after "the agent stopped:" or "handback to <role>:". */
const SAID = /^(?:the agent stopped: |(?:handed back .*?: )?handback to [\w-]+: )([\s\S]+)$/;

export function buildBlockedAdvice(reason: string | null): BlockedAdvice {
  const detail = formatRepoPaths(reason ?? '');
  const explanation = SAID.exec(detail)?.[1]?.trim() ?? null;
  const found = CASES.find(([pattern]) => pattern.test(detail));
  return found
    ? { what: found[1], advice: found[2], detail, explanation }
    : {
        what: 'The agent could not finish this task.',
        advice: 'Read the reason below, tell the agent what to do in the comment, then resume.',
        detail,
        explanation,
      };
}
