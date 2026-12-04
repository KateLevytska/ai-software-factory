/** The classes of the parts of `ht-tabs`, as its template draws them (`data-pt`, FE-UI-05); the panel has none. */
export const TABS_PARTS = {
  root: 'flex flex-col gap-4',
  /** A tab list: a bottom rule, on phones a framed pill switch. */
  tablist: 'flex border-b border-border max-sm:border max-sm:bg-canvas max-sm:on-canvas',
  /** The chosen tab is the one with `aria-selected="true"`. */
  tab: 'inline-flex h-control items-center justify-center border-b-2 border-transparent px-4 text-body font-medium text-text hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-focus aria-selected:border-primary aria-selected:font-semibold max-sm:flex-1 max-sm:border-b-0 max-sm:px-2 max-sm:aria-selected:bg-primary max-sm:aria-selected:text-text-inverse',
} as const;
