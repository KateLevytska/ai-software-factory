// A date and a clock time on a hotel's wall, as the instant they are (BKG-INV-004): a stay starts at
// the hotel's check-in time in the hotel's zone, never in the server's.
import { formatClockTime, padClockTime } from './clock-time.ts';

const MS_PER_SECOND = 1000;
const FIRST_MONTH_INDEX = 1;

/** How far the zone's wall clock is ahead of UTC at the instant, in milliseconds (negative to the west). */
function getOffsetAt(zone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find(part => part.type === type)?.value);
  const wallAsUtc = Date.UTC(
    read('year'),
    read('month') - FIRST_MONTH_INDEX,
    read('day'),
    read('hour'),
    read('minute'),
    read('second')
  );
  return wallAsUtc - Math.floor(at.getTime() / MS_PER_SECOND) * MS_PER_SECOND;
}

/**
 * The instant at which the zone's wall clock reads the date and the time (`HH:MM`). The offset is
 * read twice, so a date on the far side of a clock change still gets the offset that holds there.
 */
export function findInstantOf(zone: string, date: string, time: string): Date {
  const wall = Date.parse(`${date}T${formatClockTime(padClockTime(time))}:00Z`);
  const estimate = wall - getOffsetAt(zone, new Date(wall));
  return new Date(wall - getOffsetAt(zone, new Date(estimate)));
}
