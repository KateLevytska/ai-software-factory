import {
  BREADCRUMBS_PARTS as PARTS,
  BREADCRUMBS_TEXT,
} from '@shared/ui/breadcrumbs/breadcrumbs.constants';

/** What PrimeNG gives a part's pass-through: the step it draws. */
interface StepOptions {
  readonly context: { readonly index: number };
}

/**
 * The `pt` of PrimeNG's breadcrumb: each part gets the classes of the template's element of the same
 * `data-pt`; the last step is the page itself (`aria-current="page"`, the text colour) and the
 * separators are hidden from assistive technology.
 */
export function buildBreadcrumbsPt(stepCount: number): Record<string, unknown> {
  return {
    root: { 'aria-label': BREADCRUMBS_TEXT.navigation },
    list: { class: PARTS.list },
    item: ({ context }: StepOptions) =>
      context.index === stepCount - 1
        ? { class: PARTS.itemCurrent, 'aria-current': 'page' }
        : { class: PARTS.item, 'aria-current': null },
    separator: { class: PARTS.separator, 'aria-hidden': 'true' },
  };
}
