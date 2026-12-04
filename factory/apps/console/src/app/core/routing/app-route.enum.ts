/** Route paths of the console; every link and redirect uses these (FE-ROUTE-02, FE-CQ-01). */
export enum AppRoute {
  Home = '',
  TaskDetails = 'tasks/:taskId',
  Backlog = 'backlog',
  /** Done tasks beyond the newest on the board. */
  Archive = 'archive',
  /** The product's use cases and rules, linked to their tasks. */
  Docs = 'docs',
  Lab = 'lab',
  /** The add-on integrations: GitHub, e-mail, Jira, Figma. */
  Integrations = 'integrations',
  Product = 'product',
  // Not under /api: the dev server proxies that prefix to the orchestrator.
  Api = 'endpoints',
}
