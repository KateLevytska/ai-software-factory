import { describe, it, expect } from 'vitest';
import { buildPhoto, buildRoomOffer, buildRoomPage } from './build-room-offer';

describe('room offer builders', () => {
  it('F-21 AC-4: build what the API answers, with every value overridable', () => {
    expect(buildPhoto('x').large).toContain('x');
    expect(buildRoomOffer({ id: 'r-9' }).id).toBe('r-9');
    expect(buildRoomPage([buildRoomOffer()]).total).toBe(1);
  });
});
