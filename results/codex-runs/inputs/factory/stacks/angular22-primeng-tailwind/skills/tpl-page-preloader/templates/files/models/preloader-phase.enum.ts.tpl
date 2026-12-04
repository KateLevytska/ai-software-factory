/** Where the page preloader is: nothing yet, waiting to show, shown, or fading out. */
export enum PreloaderPhase {
  Idle = 'idle',
  Waiting = 'waiting',
  Showing = 'showing',
  Leaving = 'leaving',
}
