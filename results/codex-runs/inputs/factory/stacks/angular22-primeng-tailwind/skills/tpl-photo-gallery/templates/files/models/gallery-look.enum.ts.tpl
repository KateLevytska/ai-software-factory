/** The mosaic by the number of photos (DEF-UI-06): one place the full width, or one large and two small. */
export enum GalleryLook {
  Single = 'relative grid gap-2',
  Mosaic = 'relative grid grid-cols-2 gap-2 md:grid-cols-3 md:grid-rows-2',
}

/** A place of the mosaic: the whole width, the large one, or a small one. */
export enum GalleryTileLook {
  Whole = 'relative block h-56 w-full cursor-pointer overflow-hidden rounded-card bg-scrim md:h-80',
  Large = 'relative col-span-2 block h-56 cursor-pointer overflow-hidden rounded-card bg-scrim md:row-span-2 md:h-80',
  Small = 'relative block h-28 cursor-pointer overflow-hidden rounded-card bg-scrim md:h-auto',
}
