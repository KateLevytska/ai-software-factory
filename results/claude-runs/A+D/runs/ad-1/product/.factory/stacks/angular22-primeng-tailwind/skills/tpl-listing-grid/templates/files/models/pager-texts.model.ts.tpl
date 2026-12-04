/** Texts of a pager, from the page's constants (FE-TEXT-01). */
export interface PagerTexts {
  /** The accessible name of the pager: "Сторінки". */
  readonly label: string;
  readonly previous: string;
  readonly next: string;
  /** A page's button for screen readers: "Сторінка 2". */
  readonly page: (number: number) => string;
}
