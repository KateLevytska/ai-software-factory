/** Text of the backlog page (FE-TEXT-01). */
export const BACKLOG_TEXT = {
  back: '← Overview',
  title: 'Backlog',
  lead: 'Tasks that wait for their dependencies. The Factory opens each one by itself when everything it builds on is done, and it comes to the board.',
  empty: 'The backlog is empty: every task is on the board.',
  loading: 'Loading the backlog…',
  waitsFor: 'Waits for',
  ready: 'Its dependencies are done: it opens with the next step of the Factory.',
  agent: 'Agent',
  kind: 'Kind',
  count: 'tasks',
} as const;
