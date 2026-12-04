import type { Locator, Page } from '@playwright/test';

export interface PreloaderTimes {
  /** When the preloader's element first appeared in the page, in ms from the page's start; null while it has not. */
  readonly mounted: number | null;
  /** When its status (the part a screen reader announces) first appeared; null while it has not. */
  readonly announced: number | null;
}

const RECORDER_KEY = '__preloaderTimes';

/** Starts recording, before the page loads, when the preloader and its status first appear in it. */
export async function recordPreloaderTimes(page: Page): Promise<void> {
  await page.addInitScript(key => {
    const times: { mounted: number | null; announced: number | null } = {
      mounted: null,
      announced: null,
    };
    Object.assign(window, { [key]: times });
    new MutationObserver(() => {
      const preloader = document.querySelector('ht-preloader');
      if (preloader && times.mounted === null) times.mounted = performance.now();
      if (preloader?.querySelector('[role=status]') && times.announced === null) {
        times.announced = performance.now();
      }
    }).observe(document, { subtree: true, childList: true });
  }, RECORDER_KEY);
}

export async function readPreloaderTimes(page: Page): Promise<PreloaderTimes> {
  return page.evaluate(
    key => (window as unknown as Record<string, PreloaderTimes>)[key] as PreloaderTimes,
    RECORDER_KEY
  );
}

/** How many CSS animations are running in the element and in everything inside it. */
export async function countRunningAnimations(region: Locator): Promise<number> {
  return region.evaluate(element => element.getAnimations({ subtree: true }).length);
}
