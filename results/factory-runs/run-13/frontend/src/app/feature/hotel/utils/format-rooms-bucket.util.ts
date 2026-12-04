/** The bucket of the API for a count of rooms (BKG-RES-001): the count itself, and «3+» from the count that means «and more». */
export function formatRoomsBucket(count: number, plusFrom: number | undefined): string {
  return plusFrom !== undefined && count >= plusFrom ? `${plusFrom}+` : String(count);
}
