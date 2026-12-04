/** Limits of a room the API keeps (BKG-RES-001), mirrored so the form says them before the save. */
export const ADMIN_HOTEL_CONFIG = {
  /** Rooms in one room unit (a suite of several rooms). */
  roomsMax: 20,
  /** A room's area, m². */
  sizeMax: 10_000,
} as const;
