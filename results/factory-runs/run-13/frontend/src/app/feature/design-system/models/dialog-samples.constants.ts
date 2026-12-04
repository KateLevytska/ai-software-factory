import { REVIEW_FORM_TEXT } from '@shared/models/review-form-text.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { DESK_TEXT } from '@shared/models/desk.constants';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { DialogVariant } from '@shared/models/dialog-variant.enum';
import { CONFIRM_DIALOG_TEXT } from '@shared/ui/confirm-dialog/confirm-dialog.constants';
import { listRange } from '@shared/utils/list-range.util';
import { CARD_SAMPLE_TEXT } from './card-samples.constants';
import { ToastSampleKey } from './toast-sample-key.enum';

/** The words of the dialogs' and toasts' samples, as the design's templates show them (FE-TEXT-01). */
export const DIALOG_SAMPLE_TEXT = {
  title: 'Заголовок діалогу',
  content: 'Вміст діалогу',
  more: 'Довгий вміст прокручується всередині діалогу, а заголовок і кнопки лишаються на місці.',
  save: COMMON_TEXT.save,
  doneTitle: DESK_TEXT.confirmTitle,
  doneQuestion: 'Бронювання буде підтверджено, а гість отримає сповіщення.',
  cancelTitle: COMMON_TEXT.cancelBookingTitle,
  cancelQuestion: 'Бронювання буде скасовано. Цю дію не можна відмінити.',
  back: COMMON_TEXT.back,
  toastDoneTitle: REVIEW_FORM_TEXT.thanks,
  toastDoneDetail: 'Ваш відгук опубліковано.',
  toastErrorTitle: 'Не вдалося зберегти',
  toastErrorDetail: 'Повторіть спробу трохи пізніше.',
} as const;

/** How many further paragraphs the wide sample holds: enough to scroll inside the dialog. */
const SCROLLING_PARAGRAPHS = 12;

/** The variants of `ht-dialog` and the further paragraphs each shows after its first. */
export const DIALOG_SAMPLES = [
  { variant: DialogVariant.Default, paragraphs: [] as number[] },
  { variant: DialogVariant.Wide, paragraphs: listRange(1, SCROLLING_PARAGRAPHS) },
] as const;

/** The variants of `ht-confirm-dialog`, each with the words of its question and its buttons. */
export const CONFIRM_DIALOG_SAMPLES = [
  {
    variant: ConfirmDialogVariant.Default,
    title: DIALOG_SAMPLE_TEXT.doneTitle,
    question: DIALOG_SAMPLE_TEXT.doneQuestion,
    cancel: CONFIRM_DIALOG_TEXT.cancel,
    confirm: CARD_SAMPLE_TEXT.confirm,
  },
  {
    variant: ConfirmDialogVariant.Danger,
    title: DIALOG_SAMPLE_TEXT.cancelTitle,
    question: DIALOG_SAMPLE_TEXT.cancelQuestion,
    cancel: DIALOG_SAMPLE_TEXT.back,
    confirm: CONFIRM_DIALOG_TEXT.cancel,
  },
] as const;

/**
 * The two toasts of the gallery, one per kind: each shows only the message sent with its key. The
 * list stands in a box of its own (`transform-gpu`), because the library fixes it to the corner of
 * the screen and a transformed box is the one the fixed list is then placed in.
 */
export const TOAST_SAMPLES = [
  { name: 'default', key: ToastSampleKey.Done },
  { name: 'error', key: ToastSampleKey.Error },
] as const;
