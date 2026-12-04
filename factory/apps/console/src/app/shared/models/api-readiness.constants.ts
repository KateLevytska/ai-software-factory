import { Tone } from './tone.enum';
import { ApiReadiness } from './api-readiness.enum';

/** How each readiness is shown; the label is always there (FE-TEXT-02, FE-CQ-02). */
export const API_READINESS_PRESENTATION: Readonly<
  Record<ApiReadiness, { label: string; tone: Tone }>
> = {
  [ApiReadiness.Ready]: { label: 'Ready', tone: Tone.Success },
  [ApiReadiness.InProgress]: { label: 'In progress', tone: Tone.Info },
  [ApiReadiness.Planned]: { label: 'Planned', tone: Tone.Neutral },
  [ApiReadiness.Unplanned]: { label: 'Not planned', tone: Tone.Warning },
};

/** Shown for an operation of the contract that no task lists. */
export const NO_TASK = 'no task implements it yet';
