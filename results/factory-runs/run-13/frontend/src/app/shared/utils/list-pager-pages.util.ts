import { listRange } from './list-range.util';

/** The middle of the window of pages: the current page sits in it where the ends allow. */
const CENTRE_SHARE = 0.5;

/**
 * The page numbers a pager shows: a window of at most `visible` pages that holds `page`, in the
 * middle of it where the first and the last page allow, and never beyond them.
 */
export function listPagerPages(page: number, pageCount: number, visible: number): number[] {
  const size = Math.max(0, Math.min(visible, pageCount));
  const first = Math.min(Math.max(1, page - Math.floor(size * CENTRE_SHARE)), pageCount - size + 1);
  return listRange(first, first + size - 1);
}
