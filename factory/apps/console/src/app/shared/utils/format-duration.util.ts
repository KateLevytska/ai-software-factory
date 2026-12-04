import {
  MINUTES_PER_HOUR,
  MS_PER_SECOND,
  SECONDS_PER_MINUTE,
} from '@shared/models/units.constants';

/** A duration as people read it: 45 s, 3 min 20 s, 1 h 05 min. */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / MS_PER_SECOND));
  if (seconds < SECONDS_PER_MINUTE) return `${seconds} s`;
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const restSeconds = seconds % SECONDS_PER_MINUTE;
  if (minutes < MINUTES_PER_HOUR) return `${minutes} min${restSeconds ? ` ${restSeconds} s` : ''}`;
  const restMinutes = String(minutes % MINUTES_PER_HOUR).padStart(2, '0');
  return `${Math.floor(minutes / MINUTES_PER_HOUR)} h ${restMinutes} min`;
}
