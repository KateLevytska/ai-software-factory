import { ListFilterVariant } from '@shared/models/list-filter-variant.enum';

/** The classes of the parts of each variant of `ht-list-filter`, as its templates draw them (FE-UI-05). */
export const LIST_FILTER_PARTS: Record<
  ListFilterVariant,
  { readonly form: string; readonly search: string | null }
> = {
  [ListFilterVariant.Default]: {
    form: 'flex flex-col gap-1 lg:flex-row lg:items-start lg:gap-3',
    search: 'min-w-0 lg:flex-1',
  },
  [ListFilterVariant.Search]: { form: 'flex flex-col', search: null },
};

/** The wrapper of the status field, drawn by the default variant only. */
export const LIST_FILTER_STATUS_CLASS = 'min-w-0 lg:w-64';
