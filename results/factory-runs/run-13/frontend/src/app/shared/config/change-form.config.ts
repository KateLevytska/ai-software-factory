/** Settings of the change forms (FE-STRUCT-11). */
export const CHANGE_FORM_CONFIG = {
  /** How many cities, hotels or rooms a choice offers: the most the API gives a page (contract `ListSize`). */
  choicesSize: 100,
  /** The skeleton cards drawn while the rooms are read. */
  skeletonCount: 2,
} as const;
