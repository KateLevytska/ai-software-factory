import { PRODUCT_CONFIG } from '@core/config/product.config';
import { COMMON_TEXT } from '@shared/models/common-text.constants';

/** User-facing text of the rejection's dialog (FE-TEXT-01), in the language of `identity.locale`. */
export const REJECT_REASON_FORM_TEXT = {
  title: 'Відхилити бронювання?',
  question: (guest: string, stay: string): string =>
    `Бронювання ${guest} на ${stay} буде відхилено, а клієнт побачить причину.`,
  reasonLabel: 'Причина відмови',
  reasonRequired: `Вкажіть причину — до ${PRODUCT_CONFIG.fields.longTextMaxLength} символів`,
  reasonTooLong: `Причина — до ${PRODUCT_CONFIG.fields.longTextMaxLength} символів: скоротіть її`,
  cancel: COMMON_TEXT.cancel,
  submit: 'Відхилити',
} as const;
