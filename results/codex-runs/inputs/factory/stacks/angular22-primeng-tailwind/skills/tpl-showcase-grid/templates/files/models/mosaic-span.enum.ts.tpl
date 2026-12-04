/**
 * How many of the mosaic's 10 columns a card takes from `md` up (reference reference-landing: two
 * equal cards, then a narrow and a wide one). Below `md` every card takes the full width.
 */
export enum MosaicSpan {
  Half = 'md:col-span-5',
  Narrow = 'md:col-span-4',
  Wide = 'md:col-span-6',
}
