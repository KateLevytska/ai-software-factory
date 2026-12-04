import { ApprovalGate, WaitingReason } from '@contracts';

/** Text of the approval card (FE-TEXT-01). */
export const APPROVAL_TEXT = {
  youDecide: 'What you decide',
  agentDid: 'What the agent did',
  questions: 'Questions for you',
  questionsHint: 'Answer every question: the answers become binding decisions for all later work.',
  ownAnswer: 'Your answer',
  comment: 'Comment for the agent',
  commentPlaceholder: 'What should change? Required to send back.',
  approve: 'Approve',
  sendAnswers: 'Send answers',
  waive: 'The check is wrong: skip it',
  keepCheck: 'The check is right: fix the code',
  waiverHint: 'Decide for each finding. The task goes on as soon as every finding has a decision.',
  sendBack: 'Send back with comment',
  unanswered: 'unanswered',
  pullRequest: 'Pull request',
  branch: 'Branch',
  open: 'Open the task',
  openFull: 'Open full size:',
  titles: {
    [ApprovalGate.ProductSpec]: 'Approve the product specification',
    [ApprovalGate.ApiContract]: 'Approve the architecture and API contract',
    [ApprovalGate.Backlog]: 'Approve the backlog',
    [ApprovalGate.Theme]: 'Approve the theme',
    [ApprovalGate.Brand]: 'Approve the brand',
    [ApprovalGate.ScreenDesign]: 'Approve the screen design',
  } satisfies Record<ApprovalGate, string>,
  waiting: {
    [WaitingReason.Approval]: 'Approval',
    [WaitingReason.Answers]: 'The agent asks before it goes on',
    [WaitingReason.Waiver]: 'The agent says a check is wrong',
  } satisfies Record<WaitingReason, string>,
} as const;

/** Why a task waits (FE-AUTH-01 style: no literals in comparisons). */
export const WAITING_FOR = {
  [WaitingReason.Approval]: WaitingReason.Approval,
  [WaitingReason.Answers]: WaitingReason.Answers,
  [WaitingReason.Waiver]: WaitingReason.Waiver,
} as const satisfies Record<WaitingReason, WaitingReason>;

/** Files of a run that the card shows as pictures. */
export const IMAGE_FILE = /\.(svg|png|ico|jpe?g|webp)$/i;
