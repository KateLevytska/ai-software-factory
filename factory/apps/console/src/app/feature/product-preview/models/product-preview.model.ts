import type { PreviewService } from '@contracts';

/** A brand asset with the address of its picture. */
export interface BrandAssetViewModel {
  readonly name: string;
  readonly src: string;
}

/** One dev server as its card shows it. */
export interface PreviewServerViewModel {
  readonly service: PreviewService;
  readonly label: string;
  readonly state: string;
  readonly tone: string;
  /** Stopped or failed: it can be started. */
  readonly idle: boolean;
  readonly log: string;
}
