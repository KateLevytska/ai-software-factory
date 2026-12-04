import { ColourRole, HarmonyScheme } from '@contracts/colour';

/** A pair on a surface as the advice names it. */
interface ColourPairText {
  readonly role: string;
  readonly surface: string;
  readonly ratio: number;
  readonly required: number;
}

/** The palette colours a person changes most, in plain words (DEF-UI-04); any other shows its name. */
export const BRAND_COLOUR_LABELS: Readonly<Record<string, string>> = {
  background: 'Page background',
  scrim: 'Overlay over photos',
  primary: 'Main colour',
};

/** Text of the brand review on the approval card (FE-TEXT-01). */
export const BRAND_TEXT = {
  productName: 'Product name',
  productNameHint:
    'The name every screen shows (header, footer, page title). A new name goes back to the designer, who writes it into the brand.',
  approve: 'Approve',
  approveItem: (label: string) => `Approve ${label}`,
  ticks: (ticked: number, total: number) =>
    `Approved ${ticked} of ${total}: tick every item — the logo, each colour, the favicon, each icon and each photo — to approve the brand.`,
  allTicked: 'Tick every item of the brand first.',
  logoHint:
    'Upload your own logo (SVG, PNG or JPG): a picture is traced into an SVG here, and its colours are offered for the brand.',
  logoOriginal: 'Your picture',
  logoTraced: 'Traced into an SVG: compare it with your picture before you tick it.',
  logoRough:
    'Traced roughly (gradients or photo effects): ask the designer for 3 variants below if it does not look right.',
  logoColours: 'Colours of your logo:',
  useLogoColours: 'Use as the main colour and accent',
  logoOneColour:
    'Your logo has one colour: choose the accent below, or ask the designer for 3 variants of it.',
  photos: 'Photos',
  variants: {
    ask: 'Ask for 3 variants',
    promptLabel: (label: string) => `What should change in ${label}?`,
    placeholder: 'e.g. lighter, rounder, like the other icons',
    draw: 'Draw 3 variants',
    drawing: 'The designer is drawing them…',
    failed: (reason: string) => `The designer could not draw them: ${reason} Ask again.`,
    use: 'Use this',
    renames: (name: string) =>
      `Its wordmark reads «${name}»: taking it renames the product to ${name}.`,
  },
  colours: 'Colours',
  scheme: 'Colour scheme',
  schemeHint:
    'How the colours relate to the main colour. Another scheme goes back to the designer, who moves the other colours into it.',
  coloursHint:
    'Pick a colour to change it; the mock-up shows it at once. Changed colours become your decision for the theme.',
  changed: 'changed',
  reset: 'Undo',
  logo: 'Logo',
  favicon: 'Favicon',
  'auth-background': 'Sign-in photo',
  'hero-background': 'Banner photo',
  'profile-background': 'Profile page photo',
  'resource-background': 'Resource pages photo (e.g. hotels)',
  files: 'Logo, favicon and photos',
  none: 'none yet',
  cardPhotos: 'Photos of the home page cards',
  cardPhotosHint:
    'One photo per card, in order. Until real data has its own photos, the cards and their mocks show these.',
  uploadCards: 'Use my own photos',
  upload: 'Use my own file',
  uploadHint: (limit: string): string =>
    `SVG, PNG, ICO, JPG or WebP${limit ? ` up to ${limit}` : ''}. It replaces the designer’s file when you approve.`,
  photosHint: (format: string, target: string): string =>
    `Your photo is compressed here before it is sent: ${format} of up to ${target}, at the best quality that fits.`,
  compressing: 'Compressing…',
  yours: 'your file',
  designers: 'designer’s file',
  remove: 'Remove',
  fonts: 'Fonts',
  icons: 'Icons',
  iconsHint:
    'The only icons the screens use. An own icon is drawn by the designer; any other comes from the PrimeIcons set.',
  ownIcon: 'own',
  advice: {
    title: 'This colour does not quite fit',
    why: 'Why:',
    fits: 'A colour close to yours that fits:',
    use: 'Use it',
    none: 'No colour of this hue fits; try another hue or keep yours.',
    keep: 'Keep my colours anyway — the designer keeps them and adapts the rest of the brand around them, then brings it back for approval.',
    keepFirst: 'Change the colours that do not fit, or confirm you keep them.',
    contrast: (pair: ColourPairText): string =>
      `${pair.role} on “${pair.surface}” reads at ${pair.ratio}:1; it needs at least ${pair.required}:1 to stay readable (WCAG 2.2 AA).`,
    harmony: (offset: number, scheme: string): string =>
      `its hue is ${offset}° away from the ${scheme} scheme the palette follows, so it looks like it belongs to another brand.`,
    danger: (distance: number, required: number): string =>
      `its hue is only ${distance}° from the colour of errors (at least ${required}° apart), so it reads as a warning.`,
    fitsScheme: 'Your colour fits as it is in the scheme:',
    useScheme: (scheme: string) => `Switch to ${scheme}`,
    roles: {
      [ColourRole.Text]: 'Text',
      [ColourRole.TextSecondary]: 'Secondary text',
      [ColourRole.Link]: 'A link',
      [ColourRole.Danger]: 'An error message',
      [ColourRole.Border]: 'A border',
      [ColourRole.Icon]: 'An icon',
      [ColourRole.Focus]: 'The focus ring',
      [ColourRole.Primary]: 'The main button',
      [ColourRole.TextInverse]: 'The label of the main button',
      [ColourRole.OutlinedAction]: 'An outlined button',
    } satisfies Record<ColourRole, string>,
    schemes: {
      [HarmonyScheme.Monochromatic]: 'one-hue',
      [HarmonyScheme.Analogous]: 'neighbouring-hues',
      [HarmonyScheme.Complementary]: 'complementary',
      [HarmonyScheme.SplitComplementary]: 'split-complementary',
      [HarmonyScheme.Triadic]: 'triadic',
    } satisfies Record<HarmonyScheme, string>,
  },
  heading: 'Headings',
  body: 'Text',
  mockup: 'How the product looks with it',
  mock: {
    nav: ['Search', 'My bookings', 'Sign in'],
    title: 'Find a room for your dates',
    lead: 'Two hotels, free cancellation until the day before arrival.',
    checkIn: 'Check-in',
    checkInValue: '12.03.2027',
    search: 'Search',
    details: 'Details',
    room: 'Double room · Kyiv Centre',
    price: '3 400 ₴',
    perStay: 'for 2 nights',
    confirmed: 'Confirmed',
    footer: '© Hotel Booking · Help · Privacy',
  },
} as const;

/** Colours the mock-up falls back to when the palette does not name them. */
export const BRAND_FALLBACK = {
  primary: '#1f4e79',
  accent: '#c2410c',
  neutral: '#374151',
  success: '#15803d',
  surface: '#ffffff',
  onPrimary: '#ffffff',
} as const;

/** The files a person may choose instead of the designer's. */
export const BRAND_FILE_TYPES = '.svg,.png,.ico,.jpg,.jpeg,.webp';

/** The photos a person may choose when the orchestrator sent no photo rules. */
export const ANY_IMAGE = 'image/*';
