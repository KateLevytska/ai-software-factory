/** The classes of `ht-avatar`'s two looks, as its templates draw them (FE-UI-05): a photo, and the initials. */
export const AVATAR_PARTS = {
  photo:
    'block size-24 shrink-0 overflow-hidden rounded-badge border border-border bg-canvas [&_img]:size-full [&_img]:object-cover',
  initials:
    'grid size-24 shrink-0 place-items-center overflow-hidden rounded-badge border border-border bg-canvas font-heading text-subtitle on-canvas text-text',
} as const;
