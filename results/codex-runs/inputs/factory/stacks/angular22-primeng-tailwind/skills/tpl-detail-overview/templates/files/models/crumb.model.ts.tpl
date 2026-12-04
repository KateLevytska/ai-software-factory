/** A step of the breadcrumbs; the last one is the current page and has no link. */
export interface Crumb {
  readonly label: string;
  readonly link?: string;
}
