/** The looks of the design system's button (`ht-button`): one per kind of action. */
export enum ButtonVariant {
  /** Filled: the one main action of a screen. */
  Primary = 'primary',
  /** Outlined. */
  Secondary = 'secondary',
  /** Outlined in the danger colour. */
  Danger = 'danger',
  /** An action written as a link. */
  Text = 'text',
  /** Square, only an icon: needs an accessible name. */
  Icon = 'icon',
}
