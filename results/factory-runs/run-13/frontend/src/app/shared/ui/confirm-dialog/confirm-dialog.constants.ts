import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';

/**
 * Texts of `ht-confirm-dialog` (FE-TEXT-01), in the language of `identity.locale`. The closing button
 * says «Скасувати» (DEF-UI-14) unless the screen puts «Назад» in the slot `cancel`: when the action is
 * itself a cancellation, the two buttons never read the same.
 */
export const CONFIRM_DIALOG_TEXT = {
  cancel: COMMON_TEXT.cancel,
} as const;

/** The look of the confirming button of each variant: the danger look when the action destroys. */
export const CONFIRM_BUTTON_VARIANT: Record<ConfirmDialogVariant, ButtonVariant> = {
  [ConfirmDialogVariant.Default]: ButtonVariant.Primary,
  [ConfirmDialogVariant.Danger]: ButtonVariant.Danger,
};
