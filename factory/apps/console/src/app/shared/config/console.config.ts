// Settings of the console (FE-STRUCT-11): how often it polls and ticks, how long it waits, how
// much it shows. Changed here, never as literals where they are used.

/** Live timers tick once a second. */
export const TICK_MS = 1000;
/** Events that arrive together refresh the snapshot once. */
export const REFRESH_DEBOUNCE_MS = 150;
/** How often Product preview asks for the state of its servers. */
export const PREVIEW_POLL_MS = 2000;
/** A run with no step for this long is shown as quiet. */
export const QUIET_AFTER_MS = 15_000;
/** Events an activity feed shows when the page does not say how many. */
export const DEFAULT_EVENT_LIMIT = 60;
/** Floating steps of 0.05 drift (0.7999…): the photo encoder's qualities are kept to two decimals. */
export const QUALITY_DECIMALS = 100;
/** The Done column shows the tasks done last; the rest are in the archive. */
export const BOARD_DONE_SHOWN = 5;
/** Live events the console keeps in memory; older ones come from the event log. */
export const MAX_RECENT_EVENTS = 300;
/** How deep the API docs follow nested schemas when they build an example. */
export const MAX_SCHEMA_DEPTH = 6;
/** A logo of the person's own (run-8 BUG-38): the colours taken from it, the most common first. */
export const LOGO_COLOURS = {
  /** How many colours of a logo are offered. */
  max: 5,
  /** Pixels at least this transparent are background (alpha 0–255). */
  minAlpha: 128,
  /** Channels above this, or all below the dark one, are white or black background, not a colour. */
  lightChannel: 240,
  darkChannel: 16,
  /** Colours are counted in steps of 2^bits per channel, so near shades are one colour. */
  bucketBits: 4,
  /** Shades nearer than this (0–255 per channel, summed) are the same colour of the logo. */
  sameColourDistance: 48,
} as const;
/** A raster logo traced into an SVG (imagetracerjs). */
export const LOGO_TRACE = {
  /** The longer side the picture is traced at: enough for a logo, quick in the browser. */
  maxSidePx: 512,
  /** More shapes than this: gradients or photo effects, traced roughly. */
  roughPaths: 200,
  options: { numberofcolors: 8, pathomit: 8, roundcoords: 1, viewbox: true, desc: false },
} as const;
