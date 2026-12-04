import type { Photo, Role } from '@shared/api/generated/api-models';

/** The signed-in person's own profile as the UI uses it; mapped from `GET /me` in the service (FE-DATA-03). */
export interface ProfileViewModel {
  readonly id: string;
  readonly role: Role;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly emailConfirmed: boolean;
  /** The phone in the international form; none while the person gave none. */
  readonly phone: string | null;
  /** The photo's renditions on the API; none shows the initials. */
  readonly photo: Photo | null;
}

/** The values the person changes together on the profile page (`PUT /me`). */
export interface ProfileChange {
  readonly firstName: string;
  readonly lastName: string;
  /** Empty when the person has none. */
  readonly phone: string;
}
