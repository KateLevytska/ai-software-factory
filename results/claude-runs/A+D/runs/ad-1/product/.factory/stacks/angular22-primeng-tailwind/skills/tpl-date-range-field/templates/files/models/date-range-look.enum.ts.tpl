/** A date trigger's whole look by its state (FE-TW-09): one height and frame with every field (DEF-DS-01). */
export enum DateTriggerLook {
  Closed = 'on-canvas flex h-control w-full cursor-pointer items-center gap-2 rounded-control border border-border bg-canvas px-3 text-left text-text hover:border-text-secondary',
  Open = 'on-canvas flex h-control w-full cursor-pointer items-center gap-2 rounded-control border border-primary bg-canvas px-3 text-left text-text',
}

/** Where the calendar lies (DEF-UI-13): over the page from lg, in the flow where it would be cut (a dialog, a phone). */
export enum DatePanelLook {
  Overlay = 'mt-2 w-full lg:absolute lg:top-full lg:left-0 lg:z-30',
  InFlow = 'mt-2 w-full',
}
