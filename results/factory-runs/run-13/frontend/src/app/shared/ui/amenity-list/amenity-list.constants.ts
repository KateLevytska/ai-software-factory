import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';

/** The classes of one variant of `ht-amenity-list`: the list, each item and its icon. */
export interface AmenityListParts {
  readonly root: string;
  readonly item: string;
  readonly icon: string;
}

/** The parts of each variant of `ht-amenity-list`, as its templates draw them (FE-UI-05): one list per variant, never merged. */
export const AMENITY_LIST_PARTS: Record<AmenityListVariant, AmenityListParts> = {
  [AmenityListVariant.Default]: {
    root: 'flex flex-wrap gap-x-4 gap-y-1 [&>li]:inline-flex [&>li]:items-center [&>li]:gap-1.5 [&>li]:text-body-sm [&>li]:text-text',
    item: '',
    icon: 'size-4',
  },
  [AmenityListVariant.Tiles]: {
    root: 'grid grid-cols-2 gap-2 sm:grid-cols-3',
    item: 'flex min-h-control items-center gap-2 border border-border bg-canvas px-3 text-body on-canvas text-text',
    icon: 'size-5',
  },
  [AmenityListVariant.Features]: {
    root: 'flex flex-wrap gap-x-4 gap-y-2 [&>li]:inline-flex [&>li]:items-center [&>li]:gap-1.5 [&>li]:text-body-sm [&>li]:text-text',
    item: 'inline-flex items-center gap-1.5 text-body-sm text-text',
    icon: 'size-4',
  },
};
