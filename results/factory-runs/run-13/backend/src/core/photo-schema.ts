// The contract's Photo: what the photos feature and every record that has a photo answer with.
import { Type, type Static } from '@sinclair/typebox';
import { IdText } from './ids.ts';

/** The paths of the renditions on the API. */
export const Photo = Type.Object({
  id: Type.String(),
  small: Type.String(),
  medium: Type.String(),
  large: Type.String(),
});
export type Photo = Static<typeof Photo>;

/** A bound on the photos of one save (BE-ERR-02): a record with more has made a mistake. */
const MAX_PHOTOS = 100;

/** The `photoIds` of a hotel's or a room's save: in order, the first is the cover, each named once. */
export const PhotoIdsField = Type.Array(IdText, { uniqueItems: true, maxItems: MAX_PHOTOS });
