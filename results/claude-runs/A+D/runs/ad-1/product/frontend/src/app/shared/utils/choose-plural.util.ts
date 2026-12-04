import { PRODUCT_CONFIG } from '@core/config/product.config';

/** The forms of a noun by count (Ukrainian: 1 ніч, 2 ночі, 5 ночей). */
export interface PluralForms {
  readonly one: string;
  readonly few: string;
  readonly many: string;
}

const rules = new Intl.PluralRules(PRODUCT_CONFIG.identity.locale);

/** The form of each plural category; every other category takes `many`. */
const FORM_OF: Partial<Record<Intl.LDMLPluralRule, keyof PluralForms>> = { one: 'one', few: 'few' };

/** A count with its noun in the right form: "3 ночі" (BKG-RES-002: the plural of the count). */
export function choosePlural(count: number, forms: PluralForms): string {
  return `${count} ${forms[FORM_OF[rules.select(count)] ?? 'many']}`;
}
