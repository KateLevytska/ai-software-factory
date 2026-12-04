import { FilterBarVariant } from '@shared/models/filter-bar-variant.enum';

/** Texts of `ht-filter-bar` (FE-TEXT-01), in the language of `identity.locale`. */
export const FILTER_BAR_TEXT = {
  filters: 'Фільтри',
} as const;

/** The classes of the box that holds the filters, as each variant's template draws it (FE-UI-05). */
export const FILTER_BAR_CONTENT: Record<FilterBarVariant, string> = {
  [FilterBarVariant.Default]:
    'hidden flex-col gap-3 lg:flex lg:flex-row lg:flex-wrap lg:items-start',
  [FilterBarVariant.Open]: 'flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start',
};
