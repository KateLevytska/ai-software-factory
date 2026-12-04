// The clock time of a hotel's check-in: stored as a `time` (`14:00:00`), written and answered as `HH:MM`.
const CLOCK_TIME_LENGTH = 'HH:MM'.length;

/** `9:30` and `09:30` are the same time: stored as `HH:MM`. */
export const padClockTime = (time: string): string => time.padStart(CLOCK_TIME_LENGTH, '0');

/** The clock time of a `time` column, `14:00:00`, as `HH:MM`. */
export const formatClockTime = (time: string): string => time.slice(0, CLOCK_TIME_LENGTH);
