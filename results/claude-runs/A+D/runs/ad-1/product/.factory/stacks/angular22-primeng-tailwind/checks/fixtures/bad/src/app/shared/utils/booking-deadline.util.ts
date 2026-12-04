// FE-CQ-10: a helper that reads the clock and keeps module state instead of taking `now` (run-3, case 58).
let calls = 0;

export function bookingDeadline(hours: number): number {
  calls += 1;
  return Date.now() + hours * 3_600_000;
}
