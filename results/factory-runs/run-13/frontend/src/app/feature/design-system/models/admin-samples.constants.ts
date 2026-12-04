import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { SAMPLE_HOTEL_NAME } from './design-system.constants';

/** The words of the admin's list samples, as the design's templates show them (FE-TEXT-01). */
export const ADMIN_SAMPLE_TEXT = {
  name: SAMPLE_HOTEL_NAME,
  place: 'Яремче, Україна',
  facts: ['4 зірки', '12 номерів'],
  actions: { rooms: COMMON_TEXT.rooms, edit: COMMON_TEXT.edit, remove: COMMON_TEXT.remove },
  rowCount: 2,
  sectionTitle: COMMON_TEXT.sectionMain,
  fieldLabel: 'Назва',
  fieldHint: 'наприклад, Forest Lodge',
  secondFieldLabel: 'Адреса',
  back: COMMON_TEXT.back,
  save: COMMON_TEXT.save,
} as const;
