import { describe, it, expect } from 'vitest';
import { UserStatus } from '@shared/api/generated/api-models';
import { STAFF_MEMBER } from './staff-fixture';

describe('STAFF_MEMBER fixture', () => {
  it('is an active receptionist of one hotel', () => {
    expect(STAFF_MEMBER.status).toBe(UserStatus.Active);
    expect(STAFF_MEMBER.hotelName).toBe('Опера');
  });
});
