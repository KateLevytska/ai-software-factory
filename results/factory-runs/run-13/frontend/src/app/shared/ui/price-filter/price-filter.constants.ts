import { COMMON_TEXT } from '@shared/models/common-text.constants';
/** Texts of `ht-price-filter` (FE-TEXT-01), in the language of `identity.locale`. */
export const PRICE_FILTER_TEXT = {
  label: COMMON_TEXT.pricePerNight,
  from: 'Від',
  to: 'До',
  clear: COMMON_TEXT.clear,
  apply: COMMON_TEXT.apply,
  wrong: 'Ціна «від» не може бути більшою за «до»',
  perNight: 'за ніч',
  /** The trigger's words once a range is set: «від 500 до 2 000», each with its currency. */
  range: (from: string | null, to: string | null): string =>
    [from && ['від', from].join(' '), to && ['до', to].join(' ')].filter(Boolean).join(' '),
} as const;

/** The classes of the trigger, as the template of each state draws it (FE-UI-05); the open one is the focus look; a range the API refused draws the closed one in the danger colour too. */
export const PRICE_FILTER_TRIGGER = {
  closed:
    'flex h-control w-full items-center justify-between gap-2 rounded-control border border-border bg-canvas pl-3 text-body on-canvas text-text hover:border-text focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus group-aria-invalid:border-danger',
  open: 'flex h-control w-full items-center justify-between gap-2 rounded-control border border-focus bg-canvas pl-3 text-body on-canvas text-text outline-2 outline-offset-2 outline-focus group-aria-invalid:border-danger',
} as const;
