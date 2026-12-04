/** Text of the archive of done tasks (FE-TEXT-01). */
export const ARCHIVE_TEXT = {
  back: '← Overview',
  title: 'Done · archive',
  lead: 'Every done task, the newest first. The board shows only the last few.',
  loading: 'Loading the tasks…',
  search: 'Search',
  searchPlaceholder: 'Id or words of the title: F-02, sign-in',
  role: 'Agent',
  allRoles: 'All agents',
  empty: 'No done task matches.',
  count: (shown: number, total: number): string => `${shown} of ${total}`,
  doneAt: 'done',
} as const;
