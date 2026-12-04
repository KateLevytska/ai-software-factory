/** Text of the form that adds a task for one agent (FE-TEXT-01). */
export const NEW_TASK_TEXT = {
  open: 'New task',
  heading: 'New task for an agent',
  intro:
    'The task goes through the same cycle as the backlog: checks, review, QA. It is marked as added by you and counted apart.',
  role: 'Agent',
  kind: 'Kind of work',
  kindHint: 'It decides which skills the agent gets.',
  title: 'Title',
  description: 'What and why',
  descriptionPlaceholder: 'What the user or the system gets, and why. 1–3 sentences.',
  criteria: 'Acceptance criteria',
  criteriaHint: 'One per line; each must be checkable by a test.',
  dependsOn: 'Waits for',
  dependsOnHint: 'Optional. Hold Cmd or Ctrl to choose several.',
  create: 'Create task',
  cancel: 'Cancel',
  missing: 'Still missing:',
  fields: {
    kind: 'kind of work',
    title: 'title',
    description: 'description',
    criteria: 'an acceptance criterion',
  },
} as const;
