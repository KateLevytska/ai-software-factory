import { CardVariant } from '@shared/models/card-variant.enum';

/** The classes of the `<section>` of each variant of `ht-card`, as its template draws it (FE-UI-05). */
export const CARD_ROOT: Record<CardVariant, string> = {
  [CardVariant.Default]: 'rounded-card border border-border bg-canvas p-6 on-canvas',
  [CardVariant.Glass]: 'glass-card p-6 on-glass',
};
