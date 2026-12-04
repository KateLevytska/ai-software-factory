/** Text of a task card on the board and in the backlog (FE-TEXT-01). */
export const BOARD_CARD_TEXT = {
  pullRequest: 'Pull request',
  branch: 'Branch',
  comment: 'Comment',
  commentLabel: 'Comment for the agent',
  commentPlaceholder: 'What should the agent know or change?',
  cancel: 'Cancel',
  previous: 'Last attempt:',
  took: 'took',
  testsRunning: 'Tests are running',
  reopenWarning: 'Tasks that already build on it:',
  manual: 'added by you',
  actions: {
    comment: 'Add note for the next attempt',
    correct: 'Send back now',
    resume: 'Resume with this comment',
    reopen: 'Reopen with this comment',
  },
} as const;
