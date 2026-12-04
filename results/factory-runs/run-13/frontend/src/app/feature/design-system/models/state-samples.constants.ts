import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { CHOICE_FIELD_TEXT } from '@shared/ui/base-choice-field/base-choice-field.constants';
import { RESET_LABEL } from './design-system.constants';

/** The words of the states' samples, as the design's templates show them (FE-TEXT-01). */
export const STATE_SAMPLE_TEXT = {
  emptyTitle: CHOICE_FIELD_TEXT.nothingFound,
  emptyHint: 'Змініть дати, кількість гостей або фільтри — і спробуйте ще раз.',
  emptyAction: RESET_LABEL,
  errorTitle: 'Не вдалося завантажити',
  errorHint: COMMON_TEXT.checkConnection,
  errorAction: COMMON_TEXT.retry,
  preloaderContent: 'Тут буде вміст сторінки, коли він завантажиться.',
} as const;

/** The placeholders the gallery shows, one for each card they stand for. */
export const SKELETON_SAMPLES = [
  { name: 'default', variant: SkeletonCardVariant.Default },
  { name: 'room', variant: SkeletonCardVariant.Room },
  { name: 'photo', variant: SkeletonCardVariant.Photo },
  { name: 'desk', variant: SkeletonCardVariant.Desk },
  { name: 'row', variant: SkeletonCardVariant.Row },
] as const;
