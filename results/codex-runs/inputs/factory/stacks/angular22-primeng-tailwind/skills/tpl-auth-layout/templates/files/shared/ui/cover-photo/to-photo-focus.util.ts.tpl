import { PhotoFocus } from './photo-focus.enum';

/** A brand photo's focus as product.variables.yaml holds it (`right`): the side CoverPhoto keeps; else the centre. */
export const toPhotoFocus = (side: string): PhotoFocus =>
  Object.values(PhotoFocus).find(focus => focus === side) ?? PhotoFocus.Center;
