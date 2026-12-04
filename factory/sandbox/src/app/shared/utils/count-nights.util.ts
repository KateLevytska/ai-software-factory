const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

const toDayNumber = (iso: string): number => {
  const [year, month, day] = iso.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
};

/**
 * Whole nights of the half-open stay [checkIn, checkOut) given as ISO dates.
 * Counts calendar dates, not hours, so DST changes never alter the result
 * (BKG-INV-003, BKG-INV-004). Invalid or reversed input gives 0.
 */
export function countNights(checkIn: string, checkOut: string): number {
  if (!ISO_DATE.test(checkIn) || !ISO_DATE.test(checkOut)) return 0;
  return Math.max(0, toDayNumber(checkOut) - toDayNumber(checkIn));
}
