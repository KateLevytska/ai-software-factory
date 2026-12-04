/** One step of the breadcrumbs (`ht-breadcrumbs`): the words and, for a step that leads somewhere, its route. The last step is the page itself and has none. */
export interface BreadcrumbItem {
  readonly label: string;
  /** The route commands of the step's link (`['/', AppRoute.Hotels]`). */
  readonly link?: readonly string[];
}
