/** The states of a step of the design system's cascading form (`ht-step`). */
export enum StepVariant {
  /** Open: its fields are shown. */
  Open = 'default',
  /** Filled: its value and the action that opens it again. */
  Done = 'done',
  /** Waiting for the step before it. */
  Closed = 'closed',
}
