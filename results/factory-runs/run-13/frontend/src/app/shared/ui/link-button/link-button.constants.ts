import { ButtonVariant } from '@shared/models/button-variant.enum';

/** The variants a link that looks like a button has: a link is never a text or an icon button. */
export type LinkButtonVariant =
  ButtonVariant.Primary | ButtonVariant.Secondary | ButtonVariant.Danger;

/** The classes of the `<a>` of each variant of `ht-link-button` (FE-UI-05): one list per variant, never merged. */
export const LINK_BUTTON_ROOT: Record<LinkButtonVariant, string> = {
  [ButtonVariant.Primary]:
    'group inline-flex h-control items-center justify-center gap-2 rounded-control border border-primary bg-primary px-5 text-body font-semibold text-text-inverse hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:brightness-75',
  [ButtonVariant.Secondary]:
    'group inline-flex h-control items-center justify-center gap-2 rounded-control border border-primary bg-transparent px-5 text-body font-semibold text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary/20',
  [ButtonVariant.Danger]:
    'group inline-flex h-control items-center justify-center gap-2 rounded-control border border-danger bg-transparent px-5 text-body font-semibold text-danger hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:brightness-75',
};
