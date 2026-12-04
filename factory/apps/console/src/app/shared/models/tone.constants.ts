import { Tone } from './tone.enum';

/** The background of each tone (theme tokens). */
export const TONE_BACKGROUND: Readonly<Record<Tone, string>> = {
  [Tone.Neutral]: 'bg-canvas-muted',
  [Tone.Info]: 'bg-info-soft',
  [Tone.Warning]: 'bg-warning-soft',
  [Tone.Success]: 'bg-success-soft',
  [Tone.Error]: 'bg-error-soft',
};
