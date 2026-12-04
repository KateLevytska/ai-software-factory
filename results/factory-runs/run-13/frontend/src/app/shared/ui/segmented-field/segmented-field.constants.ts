const BUTTON =
  'flex h-control flex-1 items-center justify-center border border-border bg-canvas px-4 text-body font-medium on-canvas text-text hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:brightness-90 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-text-inverse';

/** The classes of the two buttons of `ht-segmented-field`, as its template draws them (FE-UI-05): the pair shares one look, the first rounds its left corners, the second its right and shares the middle border. */
export const SEGMENTED_FIELD_PARTS = {
  first: `${BUTTON} rounded-l-control`,
  second: `${BUTTON} rounded-r-control border-l-0`,
} as const;
