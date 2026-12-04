/** The widths a mockup is looked at, as the Factory photographs it (page audit: 375 and 1280 px). */
export enum PrototypeWidth {
  Phone = 375,
  Desktop = 1280,
}

/** Height of the frame a mockup is clicked through in (px). */
export const PROTOTYPE_FRAME_HEIGHT_PX = 720;

/** Text of the clickable mockups on a screen design's card (FE-TEXT-01). */
export const PROTOTYPE_TEXT = {
  heading: 'Click through the mockups',
  hint: 'The live mockups in the Product preview: links and buttons lead to the other screens, as in a prototype.',
  screens: 'Screen',
  widths: 'Width',
  width: {
    [PrototypeWidth.Phone]: 'Phone · 375 px',
    [PrototypeWidth.Desktop]: 'Desktop · 1280 px',
  } satisfies Record<PrototypeWidth, string>,
  openInTab: 'Open in a new tab',
  frameTitle: (screen: string) => `Mockup of ${screen}`,
} as const;
