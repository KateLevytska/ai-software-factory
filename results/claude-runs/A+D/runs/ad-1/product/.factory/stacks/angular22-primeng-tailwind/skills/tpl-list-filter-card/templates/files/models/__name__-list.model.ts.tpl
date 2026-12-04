/** One __name__ card (FE-DATA-03: a view model, not an API DTO). */
export interface __Name__Item {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
}

/** Filter values of the __name__ list. */
export interface __Name__FilterValue {
  query: string;
}

export const EMPTY___NAME___FILTER: __Name__FilterValue = { query: '' };
