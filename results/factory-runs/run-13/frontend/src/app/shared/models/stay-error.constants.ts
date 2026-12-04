import { PRODUCT_CONFIG } from '@core/config/product.config';
import { StayErrorKind } from './stay-error-kind.enum';

const { windowDays, maxNights } = PRODUCT_CONFIG.domain.stay;

/** What each reason says at the dates (FE-TEXT-01, DEF-FLD-09), with the product's real limits, in the language of `identity.locale`. */
export const STAY_ERROR_TEXT: Record<StayErrorKind, string> = {
  [StayErrorKind.Order]: 'Дата виїзду має бути пізніше за дату заїзду',
  [StayErrorKind.Past]: 'Заїзд не може бути в минулому',
  [StayErrorKind.Limits]: `Заїзд — не пізніше ніж за ${windowDays} днів від сьогодні; проживання — до ${maxNights} ночей`,
};
