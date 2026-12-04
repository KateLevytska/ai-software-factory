import { GalleryTileLook } from './gallery-look.enum';

/** A photo of the mosaic: which one, its look, and the name of the button that opens it. */
export interface GalleryTile {
  readonly index: number;
  readonly src: string;
  readonly look: GalleryTileLook;
  readonly label: string;
}
