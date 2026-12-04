import { BadgeVariant } from '@shared/models/badge-variant.enum';

/** The classes of one variant of `ht-badge`: the badge and its dot (a state is never colour alone; a count has no dot). */
export interface BadgeParts {
  readonly root: string;
  readonly dot: string | null;
}

/** The parts of each variant of `ht-badge`, as its template draws them (FE-UI-05). */
export const BADGE_PARTS: Record<BadgeVariant, BadgeParts> = {
  [BadgeVariant.Default]: {
    root: 'inline-flex h-6 items-center gap-1.5 rounded-badge border border-border bg-canvas px-2.5 text-body-sm font-medium on-canvas text-text',
    dot: 'size-2 rounded-badge bg-text-secondary',
  },
  [BadgeVariant.Success]: {
    root: 'inline-flex h-6 items-center gap-1.5 rounded-badge border border-success bg-success-soft px-2.5 text-body-sm font-medium on-canvas text-text',
    dot: 'size-2 rounded-badge bg-success',
  },
  [BadgeVariant.Warning]: {
    root: 'inline-flex h-6 items-center gap-1.5 rounded-badge border border-warning bg-warning-soft px-2.5 text-body-sm font-medium on-canvas text-text',
    dot: 'size-2 rounded-badge bg-warning',
  },
  [BadgeVariant.Danger]: {
    root: 'inline-flex h-6 items-center gap-1.5 rounded-badge border border-danger bg-danger-soft px-2.5 text-body-sm font-medium on-canvas text-danger',
    dot: 'size-2 rounded-badge bg-danger',
  },
  [BadgeVariant.Info]: {
    root: 'inline-flex h-6 items-center gap-1.5 rounded-badge border border-primary bg-info-soft px-2.5 text-body-sm font-medium on-canvas text-text',
    dot: 'size-2 rounded-badge bg-primary',
  },
  [BadgeVariant.Count]: {
    root: 'inline-flex h-5 min-w-5 items-center justify-center rounded-badge bg-primary px-1.5 text-body-sm font-semibold on-canvas text-text-inverse',
    dot: null,
  },
};

/** Where a badge sits on the corner of a control (the bell's unread count), as the bell's template places it. */
export const BADGE_CORNER_CLASS = 'absolute -top-0.5 -right-0.5';
