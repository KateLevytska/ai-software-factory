import { AlertVariant } from '@shared/models/alert-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { BUTTON_SAMPLE_LABEL } from './design-system.constants';

/** Texts of the sign-in components' samples (FE-TEXT-01): a column of a registration page, as the template's samples show it. */
export const AUTH_SAMPLE_TEXT = {
  linkWords: BUTTON_SAMPLE_LABEL[ButtonVariant.Text],
  eyebrow: 'Розділ',
  title: 'Заголовок сторінки',
  lead: 'Заповніть форму нижче.',
  content: 'Тут форма сторінки та її посилання.',
} as const;

/** The alerts the gallery draws, in the order of the design: what failed, and a notice that is no failure. */
export const ALERT_SAMPLES = [
  {
    name: 'default',
    variant: AlertVariant.Default,
    title: 'Не вдалося виконати запит',
    words: 'Спробуйте ще раз.',
  },
  {
    name: 'info',
    variant: AlertVariant.Info,
    title: COMMON_TEXT.done,
    words: 'Нове повідомлення.',
  },
] as const;
