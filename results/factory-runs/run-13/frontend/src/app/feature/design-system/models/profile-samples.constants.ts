import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { PHOTO_TEXT } from '@shared/models/photo-text.constants';
import { formatFileSize } from '@shared/utils/format-file-size.util';
import { formatPhotoFormats } from '@shared/utils/format-photo-formats.util';
import { MENU_SAMPLE_USER } from './menu-samples.constants';

const { locale } = PRODUCT_CONFIG.identity;
const formats = formatPhotoFormats(PRODUCT_CONFIG.photos.formats, locale);
const limit = formatFileSize(PRODUCT_CONFIG.photos.maxUploadBytes, locale);

/** The samples of the profile's components, as `profile.html` shows them (FE-TEXT-01). */
export const PROFILE_SAMPLES = {
  initials: 'ОІ',
  fullName: MENU_SAMPLE_USER.fullName,
  role: MENU_SAMPLE_USER.role,
  email: MENU_SAMPLE_USER.email,
  emailLabel: ACCOUNT_FIELD_TEXT.email,
  confirmed: ACCOUNT_FIELD_TEXT.emailConfirmed,
  notConfirmed: ACCOUNT_FIELD_TEXT.emailNotConfirmed,
  change: COMMON_TEXT.edit,
  photoHint: PHOTO_TEXT.hint(formats, limit),
  photoError: PHOTO_TEXT.wrongType(formats),
} as const;
