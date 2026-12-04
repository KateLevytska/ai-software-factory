/** Texts every text control shares (FE-TEXT-01), in the language of `identity.locale`. */
export const TEXT_CONTROL_TEXT = {
  /** An error that came without its own words still says what to do (DEF-FLD-09). */
  invalid: 'Перевірте значення цього поля й виправте його',
} as const;

/**
 * What every field's frame has, as the designer's templates draw it (`data-pt`, FE-UI-05): the root
 * (`group`: its `aria-invalid` and `aria-disabled` drive the look of what is inside), the hint line
 * and the error line kept under the frame, so nothing moves when the error shows (DEF-DS-01).
 */
export const FIELD_FRAME_PARTS = {
  root: 'group flex w-full min-w-0 flex-col',
  /** The label as screen readers read it, whatever the field shows (DEF-DS-04). */
  srLabel: 'sr-only',
  hint: 'min-h-5 text-body-sm text-text-secondary group-aria-invalid:hidden',
  error: 'hidden min-h-5 text-body-sm text-danger group-aria-invalid:block',
  /** The white surface the empty field's overlaid word lies on (DEF-DS-05, D-14): a column label, or a row frame. */
  surface: 'relative flex rounded-control bg-canvas on-canvas',
  surfaceColumn: 'relative flex flex-col rounded-control bg-canvas on-canvas',
} as const;

/** The states of a field's control — disabled, error, hover, focus — the same in every field's template. */
export const FIELD_CONTROL_STATES =
  'group-aria-disabled:cursor-not-allowed group-aria-disabled:opacity-50 group-aria-invalid:border-danger placeholder:text-text-secondary hover:border-text focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
