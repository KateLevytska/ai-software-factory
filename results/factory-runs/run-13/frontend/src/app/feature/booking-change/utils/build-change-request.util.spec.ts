import { describe, it, expect } from 'vitest';
import { buildChangeRequest } from './build-change-request.util';

describe('buildChangeRequest', () => {
  it('F-26 AC-3: names the room, both dates and the guests the API takes', () => {
    expect(buildChangeRequest('r-2', { checkIn: '2026-12-10', checkOut: '2026-12-13' }, 3)).toEqual(
      {
        roomId: 'r-2',
        checkIn: '2026-12-10',
        checkOut: '2026-12-13',
        guests: 3,
      }
    );
  });
});
