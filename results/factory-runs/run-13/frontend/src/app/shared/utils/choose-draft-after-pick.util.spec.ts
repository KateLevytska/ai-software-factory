import { describe, it, expect } from 'vitest';
import { chooseDraftAfterPick } from './choose-draft-after-pick.util';

const MAX_NIGHTS = 30;
const buildDay = (month: number, day: number) => new Date(2026, month, day);

describe('chooseDraftAfterPick', () => {
  it('F-04 AC-3: keeps a start with no end, and a stay within the longest', () => {
    const start = [buildDay(11, 10)];
    expect(chooseDraftAfterPick(start, MAX_NIGHTS)).toBe(start);
    const stay = [buildDay(11, 10), buildDay(11, 13)];
    expect(chooseDraftAfterPick(stay, MAX_NIGHTS)).toBe(stay);
    expect(chooseDraftAfterPick(null, MAX_NIGHTS)).toBeNull();
  });

  it('F-04 AC-3: clears the choice when the chosen check-in is pressed again', () => {
    expect(chooseDraftAfterPick([buildDay(11, 10), buildDay(11, 10)], MAX_NIGHTS)).toBeNull();
  });

  it('F-04 AC-3: starts over from a check-out past the longest stay, and keeps exactly the longest', () => {
    const tooLong = [buildDay(10, 1), buildDay(11, 5)];
    expect(chooseDraftAfterPick(tooLong, MAX_NIGHTS)).toEqual([buildDay(11, 5)]);
    const longest = [buildDay(10, 1), buildDay(10, 31)];
    expect(chooseDraftAfterPick(longest, MAX_NIGHTS)).toBe(longest);
  });
});
