/**
 * How a page number of the pager looks: the current page filled with the accent, the others on the
 * canvas. Each state carries its whole look, so no two colours compete on one button (FE-TW-09).
 */
export enum PageLook {
  Current = 'size-control cursor-pointer rounded-control bg-primary font-medium text-text-inverse hover:bg-primary-hover',
  /** A white button on the scrim brings the page's colours back (on-canvas), or its number is white on white. */
  Other = 'on-canvas size-control cursor-pointer rounded-control bg-canvas font-medium text-text hover:bg-background',
}
