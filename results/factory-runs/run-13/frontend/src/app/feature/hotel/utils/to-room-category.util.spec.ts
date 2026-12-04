import { describe, it, expect } from 'vitest';
import { RoomCategory } from '@shared/api/generated/api-models';
import { toRoomCategory } from './to-room-category.util';

describe('toRoomCategory', () => {
  it('F-21 AC-3: reads the API’s categories and nothing else, the empty choice included', () => {
    expect(toRoomCategory('SUITE')).toBe(RoomCategory.Suite);
    expect(toRoomCategory('')).toBeNull();
    expect(toRoomCategory('PALACE')).toBeNull();
    expect(toRoomCategory(null)).toBeNull();
  });
});
