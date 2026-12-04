/** The test browser lacks two things the library's overlays ask: `matchMedia` (no query matches) and `scrollIntoView` (nothing to scroll). */
export function setFakeBrowserApis(): void {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  });
  Element.prototype.scrollIntoView = () => undefined;
}
