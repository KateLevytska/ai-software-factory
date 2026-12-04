import type { User } from '../../core/db-types.ts';
import { fileUrl } from '../../core/storage.ts';

/** An account as the API shows it to its owner and to admins. */
export function presentUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.first_name,
    lastName: user.last_name,
    phone: user.phone,
    role: user.role,
    hotelId: user.hotel_id,
    status: user.status,
    photoUrl: fileUrl(user.photo_key),
    emailConfirmed: user.email_confirmed_at !== null,
  };
}

export type PresentedUser = ReturnType<typeof presentUser>;
