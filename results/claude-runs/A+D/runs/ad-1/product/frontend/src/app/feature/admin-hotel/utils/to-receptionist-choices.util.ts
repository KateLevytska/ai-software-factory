import { Role, StaffMember, UserStatus } from '@shared/api/generated/api-models';
import { ChoiceOption } from '@shared/models/stay-change.model';

/**
 * The receptionists a hotel may be given (BKG-STAFF-001): the active ones, by name and e-mail, with
 * the hotel each already serves (assigning one here moves them, a receptionist serves one hotel).
 */
export function toReceptionistChoices(staff: readonly StaffMember[]): ChoiceOption[] {
  return staff
    .filter(member => member.role === Role.Receptionist && member.status === UserStatus.Active)
    .map(member => {
      const name = [member.firstName, member.lastName].filter(Boolean).join(' ') || member.email;
      const parts = [name, name === member.email ? null : member.email, member.hotelName];
      return { label: parts.filter(Boolean).join(' · '), value: member.id };
    });
}
