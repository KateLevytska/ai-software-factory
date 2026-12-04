import { describe, it, expect } from 'vitest';
import { Role } from '@shared/api/generated/api-models';
import { buildHeaderUser } from './build-header-user.util';
import { ROLE_LABELS } from './layout.constants';

describe('buildHeaderUser', () => {
  it('F-15 AC-2: keeps the name and the e-mail and gives each role its own words', () => {
    const person = { firstName: 'Андрій', lastName: 'Мельник', email: 'a@hotel.ua' };

    const users = Object.values(Role).map(role => buildHeaderUser({ ...person, role }));

    expect(users.map(user => user.roleLabel)).toEqual(Object.values(ROLE_LABELS));
    expect(new Set(users.map(user => user.roleLabel)).size).toBe(Object.values(Role).length);
    expect(users[1]).toEqual({ ...person, role: Role.Receptionist, roleLabel: 'Рецепціоніст' });
  });
});
