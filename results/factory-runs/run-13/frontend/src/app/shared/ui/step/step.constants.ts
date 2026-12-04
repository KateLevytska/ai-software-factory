import { StepVariant } from '@shared/models/step-variant.enum';

/** The classes of the parts of each variant of `ht-step`, as its templates draw them (FE-UI-05). */
export const STEP_PARTS: Record<
  StepVariant,
  { readonly root: string; readonly badge: string; readonly title: string }
> = {
  [StepVariant.Open]: {
    root: 'grid grid-cols-[2rem_1fr] gap-x-4 gap-y-3',
    badge:
      'grid size-8 place-items-center rounded-badge border border-primary bg-canvas text-body-sm font-semibold on-canvas text-text',
    title: 'font-heading text-lead text-text',
  },
  [StepVariant.Done]: {
    root: 'grid grid-cols-[2rem_1fr_auto] items-center gap-x-4 gap-y-1',
    badge:
      'grid size-8 place-items-center rounded-badge border border-primary bg-primary text-text-inverse',
    title: 'font-heading text-lead text-text',
  },
  [StepVariant.Closed]: {
    root: 'grid grid-cols-[2rem_1fr] items-center gap-x-4 gap-y-1',
    badge:
      'grid size-8 place-items-center rounded-badge border border-border bg-canvas text-body-sm font-semibold on-canvas text-text-secondary',
    title: 'font-heading text-lead text-text-secondary',
  },
};
