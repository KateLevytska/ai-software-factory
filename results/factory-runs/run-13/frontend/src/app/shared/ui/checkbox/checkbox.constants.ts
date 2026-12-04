/** The classes of the parts of `ht-checkbox`, as its template draws them (`data-pt`, FE-UI-05). */
export const CHECKBOX_PARTS = {
  label: 'group inline-flex min-h-control cursor-pointer items-center gap-3 text-body text-text',
  /** The library's root: the box's frame, the input laid over the box. */
  root: 'relative inline-flex size-6 shrink-0',
  input: 'peer absolute inset-0 size-full cursor-pointer opacity-0',
  box: 'grid size-6 place-items-center rounded-control border border-border bg-canvas on-canvas text-text-inverse group-hover:border-text peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:opacity-50',
} as const;
