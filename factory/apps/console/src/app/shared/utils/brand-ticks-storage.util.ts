/** Where the ticks of a brand card are kept in this browser, so a reload keeps them. */
const buildStorageKey = (key: string): string => `fc-brand-ticks:${key}`;

/** The ticked items of a brand card; none when the browser keeps nothing. */
export function readBrandTicks(key: string): string[] {
  if (!key) return [];
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(buildStorageKey(key)) ?? '[]');
    return Array.isArray(stored) ? stored.filter(item => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

/** Keeps the ticks; a browser that keeps nothing only loses them on reload. */
export function writeBrandTicks(key: string, items: readonly string[]): void {
  if (!key) return;
  try {
    localStorage.setItem(buildStorageKey(key), JSON.stringify(items));
  } catch {
    // private mode or full storage: the ticks stay for this page only
  }
}
