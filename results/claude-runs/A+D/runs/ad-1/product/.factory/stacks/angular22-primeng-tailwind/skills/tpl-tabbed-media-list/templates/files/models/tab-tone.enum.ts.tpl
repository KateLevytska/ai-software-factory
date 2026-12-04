/**
 * How a tab looks: on phones a pill switch on canvas (the selected tab filled with the accent, its
 * label `text-inverse`), from md an underlined row on the page's photo, where the tabs read the
 * scrim's colours (`md:on-scrim`): the selected tab in the accent colour, underlined.
 */
export enum TabTone {
  Selected = 'bg-primary text-text-inverse md:border-primary md:bg-transparent md:text-primary',
  Idle = 'text-text md:border-transparent',
}
