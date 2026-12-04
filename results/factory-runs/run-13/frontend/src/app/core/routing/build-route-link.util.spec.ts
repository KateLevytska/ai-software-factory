import { describe, it, expect } from 'vitest';
import { AppRoute } from './app-route.enum';
import { buildRouteLink } from './build-route-link.util';

describe('buildRouteLink', () => {
  it('F-35 AC-1: fills the id of a room into its form route as one command', () => {
    expect(buildRouteLink(AppRoute.AdminRoomEdit, { roomId: 'r-1' })).toEqual(['/admin/rooms/r-1']);
  });

  it('F-35 AC-1: fills the hotel of the rooms list and encodes what is not safe in an address', () => {
    expect(buildRouteLink(AppRoute.AdminHotelRooms, { hotelId: 'a b/1' })).toEqual([
      '/admin/hotels/a%20b%2F1/rooms',
    ]);
  });
});
