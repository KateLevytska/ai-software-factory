import { PhotoDirection } from '../models/photo-direction.enum';

/** The photo the viewer moves to from `index` among `count`: the one before or after, the last and the first meeting. */
export function findPhotoIndex(index: number, count: number, direction: PhotoDirection): number {
  if (count <= 0) return 0;
  const step = direction === PhotoDirection.Next ? 1 : count - 1;
  return (index + step) % count;
}
