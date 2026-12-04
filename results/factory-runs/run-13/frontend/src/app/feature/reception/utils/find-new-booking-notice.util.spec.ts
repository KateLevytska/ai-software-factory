import { describe, it, expect } from 'vitest';
import { ListView } from '@shared/models/list-view.enum';
import { NewBookingNotice } from '../models/new-booking-notice.enum';
import { findNewBookingNotice } from './find-new-booking-notice.util';

const NONE = { takenRoom: null, failure: null, roomsView: null };

describe('findNewBookingNotice', () => {
  it('F-32 AC-3: a room taken meanwhile is said before everything else @BKG-INV-001', () => {
    expect(
      findNewBookingNotice({ takenRoom: 'Стандарт 101', failure: 'x', roomsView: ListView.Empty })
    ).toBe(NewBookingNotice.RoomTaken);
  });

  it('F-32 AC-3: no free room on the dates says so', () => {
    expect(findNewBookingNotice({ ...NONE, roomsView: ListView.Empty })).toBe(
      NewBookingNotice.NoRooms
    );
  });

  it('F-32 AC-3: a failed read of the rooms and a failed creation have their own notices', () => {
    expect(findNewBookingNotice({ ...NONE, roomsView: ListView.Error })).toBe(
      NewBookingNotice.RoomsFailed
    );
    expect(findNewBookingNotice({ ...NONE, failure: 'x' })).toBe(NewBookingNotice.Failed);
  });

  it('F-32 AC-3: rooms not asked, loading or listed need no notice', () => {
    for (const roomsView of [null, ListView.Loading, ListView.Loaded])
      expect(findNewBookingNotice({ ...NONE, roomsView })).toBeNull();
  });
});
