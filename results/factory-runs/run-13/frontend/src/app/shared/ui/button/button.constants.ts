import { ButtonVariant } from '@shared/models/button-variant.enum';

/** The classes of the parts of one variant, as its template draws them (`data-pt`). */
export interface ButtonParts {
  /** The button itself. */
  readonly root: string;
  /** The wrapper of the leading icon, hidden while busy. */
  readonly icon: string;
  /** The wrapper of the spinner, shown while busy. */
  readonly loadingIcon: string;
  /** The spinner icon. */
  readonly spinner: string;
}

/** The spinner's wrapper and icon, the same in four variants of the template. */
const LOADING_ICON = 'hidden group-aria-busy:inline-flex';
const SPINNER = 'size-4 animate-spin motion-reduce:animate-none';

/** The parts of each variant of `ht-button` (FE-UI-05): one list per variant, never merged. */
export const BUTTON_PARTS: Record<ButtonVariant, ButtonParts> = {
  [ButtonVariant.Primary]: {
    root: 'group inline-flex h-control items-center justify-center gap-2 rounded-control border border-primary bg-primary px-5 text-body font-semibold text-text-inverse hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:brightness-75 disabled:cursor-not-allowed disabled:opacity-50',
    icon: 'inline-flex group-aria-busy:hidden',
    loadingIcon: LOADING_ICON,
    spinner: SPINNER,
  },
  [ButtonVariant.Secondary]: {
    root: 'group inline-flex h-control items-center justify-center gap-2 rounded-control border border-primary bg-transparent px-5 text-body font-semibold text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-50',
    icon: 'inline-flex group-aria-busy:hidden',
    loadingIcon: LOADING_ICON,
    spinner: SPINNER,
  },
  [ButtonVariant.Danger]: {
    root: 'group inline-flex h-control items-center justify-center gap-2 rounded-control border border-danger bg-transparent px-5 text-body font-semibold text-danger hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:brightness-75 disabled:cursor-not-allowed disabled:opacity-50',
    icon: 'inline-flex group-aria-busy:hidden',
    loadingIcon: LOADING_ICON,
    spinner: SPINNER,
  },
  [ButtonVariant.Text]: {
    root: 'group inline-flex h-control items-center justify-center gap-2 rounded-control px-2 text-body font-semibold text-link underline underline-offset-4 hover:bg-primary/10 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-50',
    icon: 'inline-flex group-aria-busy:hidden',
    loadingIcon: LOADING_ICON,
    spinner: SPINNER,
  },
  [ButtonVariant.Icon]: {
    root: 'group inline-flex size-control items-center justify-center rounded-control border border-transparent bg-transparent text-text hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-50',
    icon: 'inline-flex size-5 group-aria-busy:hidden',
    loadingIcon: LOADING_ICON,
    spinner: 'size-5 animate-spin motion-reduce:animate-none',
  },
};
