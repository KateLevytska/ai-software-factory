/** How far an operation of the contract is built (run-3, case 48). */
export enum ApiReadiness {
  /** The backend task that implements it is done: it runs in the product. */
  Ready = 'ready',
  /** A backend task implements it now. */
  InProgress = 'in-progress',
  /** A backend task in the backlog will implement it. */
  Planned = 'planned',
  /** No task implements it (yet). */
  Unplanned = 'unplanned',
}
