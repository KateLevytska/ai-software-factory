/**
 * How many steps of a cascading form are open: every step up to the first one that is not done
 * yet, that one included; all of them once each is done.
 */
export function countOpenSteps(done: readonly boolean[]): number {
  const firstOpen = done.indexOf(false);
  return firstOpen === -1 ? done.length : firstOpen + 1;
}
