/** Texts of `ht-selection-bar` (FE-TEXT-01), in the language of `identity.locale`. */
export const SELECTION_BAR_TEXT = {
  selected: (selectedCount: number, totalCount: number): string =>
    `Вибрано ${selectedCount} з ${totalCount}`,
} as const;
