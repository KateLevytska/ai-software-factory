// imagetracerjs ships no types: the one call the console makes (raster logo → SVG, run-8 BUG-38).
// The module is an object of functions (CommonJS); each is imported by name.
declare module 'imagetracerjs' {
  export function imagedataToSVG(
    image: ImageData,
    options?: Readonly<Record<string, number | boolean>>
  ): string;
}
