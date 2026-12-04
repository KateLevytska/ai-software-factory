// A staff member as the API answers it, for the staff specs (FE-TEST-06).
import { Role, StaffMember, UserStatus } from '@shared/api/generated/api-models';

export const STAFF_MEMBER: StaffMember = {
  id: 'staff-1',
  firstName: 'Олена',
  lastName: 'Коваль',
  email: 'olena@mail.com',
  role: Role.Receptionist,
  hotelId: 'hotel-1',
  hotelName: 'Опера',
  addedAt: '2026-01-02T10:00:00Z',
  status: UserStatus.Active,
  lastSignInAt: '2026-03-05T08:00:00Z',
};
