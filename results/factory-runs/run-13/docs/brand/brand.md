# Brand

## Mood

The product is a hotel chain's booking service. The owner chose a black and white scheme, and the four photos she provided are warm and natural: stone, wood, olive trees, the sea. The brand sets a calm, editorial monochrome frame around them. The photos supply the colour and the interface stays out of their way, so the hotels are what people look at.

## Scheme and roles

The scheme is monochromatic: one neutral hue, no colour wheel. The 60-30-10 split is made with lightness instead of hue.

- **60 % — neutral surfaces.** The `background` of the pages, with white `canvas` for cards and dialogs, and the photos under their overlay.
- **30 % — secondary tones.** `neutral` for text, `neutral-600` for secondary text, `neutral-300` for borders and the outline of controls.
- **10 % — the brand colour.** `primary` is a near-black. It carries only the main action of a screen, the focus ring and links. A filled black button is the strongest thing on a white page, which is all it needs to be.
- **`accent`** is a dark grey step, used for selected states and small highlights (an active tab, a chosen day). It does not change hue, so it never competes with the main action and never sits near the danger red.
- **`success`, `warning`, `danger`** keep their hues because a state must never be only grey. They are semantic exceptions, deepened until they read as AA on every surface. They are never the only signal: a state also has a word or an icon.
- **`scrim`** is a neutral near-black taken from the photos' darkest tones. Text on a photo sits on it. On the scrim the main action inverts: a white fill with a dark label, because a black button vanishes on black.

## Surfaces

- `page` and `canvas`: dark text and a black filled action.
- `glass-on-photo-dark` and `glass-on-photo-light`: translucent white cards over a photo's darkest and lightest tone. The secondary text and the borders are darker than on the page, so they pass on the greyer glass. The darkest glass is measured at the tone the personal pages' photo really gives under the 70 % card, and `danger` takes a deeper shade of its hue on both glass surfaces, so an outlined danger button reads there.
- `scrim`: white text, lighter secondary text, and the inverted action.
- `header` and `footer`: both light, so the logo reads on its own surface without a second variant.

## Logo and favicon

The mark is a circle split into a black half and a white half with a grey ring: the choice the product name speaks of, and black and white at once. The wordmark and the ring are a mid grey so the logo reads on both light and dark backgrounds. The favicon is the same mark on a black rounded square with a grey keyline, so it also holds on a dark browser tab.

- Clear space: half the mark's diameter on every side.
- Minimum size: 32 px high for the logo, 16 px for the favicon.

## Fonts

Headings use a geometric sans with a strong presence, which suits the monochrome. Body text uses a neutral, very readable sans for long descriptions and forms. Both have Cyrillic.

## Icons

Interface icons come from the stack's set. The values of a closed list that PrimeIcons lacks (breakfast, balcony, air conditioning, minibar, kettle, bath, shower, sea view, mountain view, pool) are own icons in one outlined style: 24 px, a 1.75 stroke, round ends, one colour from the text beside them.

## Compromises

- The logo's grey wordmark is weaker on white than a black one would be, in exchange for working on dark backgrounds. If the product shows the logo only on light surfaces, a black wordmark is stronger.
- The photos are warm and the brand is neutral. The brand reads as a plain frame and the photos stay in front of it. A warm accent would compete with them.

## What not to do

- Do not use the accent or the danger colour as a decoration.
- Do not put the black action on the scrim or on a photo: use the inverted one.
- Do not recolour, crop or put a gradient into the photos. The pages add their own overlay.
- Do not tint the logo or set it on a busy part of a photo.
