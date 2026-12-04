import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { STAFF_TABLE_TEXT } from '@shared/models/staff-table.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** User-facing text of the add dialog (FE-TEXT-01, the design's `admin-staff.md` §9), in the language of `identity.locale`. */
export const ADD_STAFF_TEXT = {
  title: 'Додати співробітника',
  emailLabel: ACCOUNT_FIELD_TEXT.email,
  emailHint: ACCOUNT_FIELD_TEXT.emailHint,
  roleLabel: STAFF_TABLE_TEXT.role,
  hotelLabel: COMMON_TEXT.hotel,
  hotelsFailed: COMMON_TEXT.hotelsLoadFailed,
  cancel: COMMON_TEXT.cancel,
  submit: COMMON_TEXT.add,
} as const;
