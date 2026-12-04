const FIRST_PAGE = 1;

/** The page the URL names, counted from 1; anything that is not a whole number from 1 is the first page. */
export function readPageNumber(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= FIRST_PAGE ? page : FIRST_PAGE;
}
