import type { AlertVariant } from './alert-variant.enum';

/** What an alert over a form or a step says: its title and its words; the kind of alert is a failure unless told otherwise. */
export interface AlertNotice {
  readonly variant?: AlertVariant;
  readonly title: string;
  readonly text: string;
}
