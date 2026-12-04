import { PreviewServiceName, PreviewServiceState } from '@contracts';

/** User-facing text of the product preview page (FE-TEXT-01). */
export const PRODUCT_PREVIEW_TEXT = {
  title: 'Product preview',
  lead: 'The app the agents are building, served from the product repository with hot reload: every change an agent saves appears here.',
  revision: 'Repository at',
  unavailable:
    'The preview runs with real agents only (FACTORY_PROVIDER=subscription or api): in the demo the agents write no code. Restart the orchestrator with a provider to see the product.',
  site: 'Site',
  siteIdle: 'The site is not running. Start the frontend to see it here.',
  siteStarting: 'The first build of the site takes up to a minute…',
  siteFailed: 'The site could not start. Its log below says why.',
  reload: 'Reload',
  openTab: 'Open in a new tab',
  viewports: { desktop: 'Desktop', tablet: 'Tablet', mobile: 'Mobile' },
  frameTitle: 'The product under construction',
  start: 'Start',
  stop: 'Stop',
  restart: 'Restart',
  startAll: 'Start the product',
  log: 'Log',
  brand: {
    title: 'Brand assets',
    lead: 'Your logo, favicon or photos (svg, png, ico, jpg, webp; up to 2 MB). Add them before you press Start: the designer and the frontend agent build on them instead of inventing their own.',
    upload: 'Add files',
    empty:
      'No assets yet: the designer will propose a logo, a favicon and a palette for your approval.',
    failed: 'The file could not be added: it must be an image of at most 2 MB.',
  },
  logEmpty: 'No output yet.',
  services: {
    [PreviewServiceName.Frontend]: 'Frontend · Angular dev server',
    [PreviewServiceName.Backend]: 'Backend · Fastify API',
  } satisfies Record<PreviewServiceName, string>,
  states: {
    [PreviewServiceState.Stopped]: 'Stopped',
    [PreviewServiceState.Starting]: 'Starting',
    [PreviewServiceState.Running]: 'Running',
    [PreviewServiceState.Failed]: 'Failed',
  } satisfies Record<PreviewServiceState, string>,
} as const;

/** Tone of a dev server state (colour is never the only signal: the label is always shown). */
export const PREVIEW_STATE_TONE: Readonly<Record<PreviewServiceState, string>> = {
  [PreviewServiceState.Stopped]: 'bg-canvas-muted text-text-secondary',
  [PreviewServiceState.Starting]: 'bg-warning-soft',
  [PreviewServiceState.Running]: 'bg-success-soft',
  [PreviewServiceState.Failed]: 'bg-error-soft',
};

/** Width of the site frame per viewport. */
export const PREVIEW_VIEWPORTS = {
  desktop: 'w-full',
  tablet: 'w-3xl max-w-full',
  mobile: 'w-sm max-w-full',
} as const;

export type PreviewViewport = keyof typeof PREVIEW_VIEWPORTS;
