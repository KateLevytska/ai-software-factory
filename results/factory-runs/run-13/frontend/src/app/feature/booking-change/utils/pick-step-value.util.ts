import type { BookingChangeStart, StepSource } from '@shared/models/booking-change.model';

/**
 * The computation of a step's `linkedSignal` (BKG-LC-002: «a changed earlier field resets the later
 * ones»): the booking's own value when the booking has just been read, what the person has chosen while
 * the steps before it are as they were, and `empty` once one of them changed.
 */
export function pickStepValue<Value>(
  fromStart: (start: BookingChangeStart) => Value,
  empty: Value
): (source: StepSource, previous?: { source: StepSource; value: Value }) => Value {
  return (source, previous) => {
    if (!previous || previous.source.start !== source.start) return fromStart(source.start);
    return previous.source.key === source.key ? previous.value : empty;
  };
}
