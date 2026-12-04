// The page of a list, written once (BE-API-05): the contract's Page and ListSize parameters, the
// answer `{ items, total, page, size }`, and the one step every list repeats — the rows of a window
// and the total, read together.
import {
  Type,
  type Static,
  type TObject,
  type TSchema,
  type TArray,
  type TInteger,
} from '@sinclair/typebox';

/** What a column of integers holds: a page this far is an offset below 2 147 483 647 (BE-ERR-02). */
const MAX_PAGE = 1_000_000;
const MAX_PAGE_SIZE = 100;
const FIRST_PAGE = 0;
/** The contract's default size of a page: the largest one, so a list without `size` is whole up to it. */
const DEFAULT_PAGE_SIZE = 100;

/** The `page` and `size` of a list's query (the contract's Page and ListSize), spread into its schema. */
export const PageFields = {
  page: Type.Optional(
    Type.Integer({
      minimum: FIRST_PAGE,
      maximum: MAX_PAGE,
      default: FIRST_PAGE,
      description: 'From 0',
    })
  ),
  size: Type.Optional(
    Type.Integer({ minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PAGE_SIZE })
  ),
};

/** The answer of a list: one page of items, the total of all of them, and which page of what size it is. */
export const PageOf = <Item extends TSchema>(
  item: Item
): TObject<{ items: TArray<Item>; total: TInteger; page: TInteger; size: TInteger }> =>
  Type.Object({
    items: Type.Array(item),
    total: Type.Integer(),
    page: Type.Integer(),
    size: Type.Integer(),
  });

export interface Page<Item> {
  readonly items: Item[];
  readonly total: number;
  readonly page: number;
  readonly size: number;
}

/** Which page of which size a request asks for, with the defaults of the contract filled in. */
export interface PageRequest {
  readonly page: number;
  readonly size: number;
}

/** The rows a page covers: how many to take and how many to skip. */
export interface PageWindow {
  readonly limit: number;
  readonly offset: number;
}

export type PageQuery = Static<TObject<typeof PageFields>>;

export const readPageRequest = (query: PageQuery): PageRequest => ({
  page: query.page ?? FIRST_PAGE,
  size: query.size ?? DEFAULT_PAGE_SIZE,
});

/** A `LIKE` pattern for "contains this text": the characters that mean something to `LIKE` are escaped (part-of-text search of every list). */
export const buildContainsPattern = (text: string): string =>
  `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/** The rows of a page and the total of the list, read together (one function for every list, BE-CQ-13). */
export async function loadPage<Item>(
  request: PageRequest,
  source: {
    readonly list: (window: PageWindow) => Promise<Item[]>;
    readonly count: () => Promise<number>;
  }
): Promise<Page<Item>> {
  const window = { limit: request.size, offset: request.page * request.size };
  const [items, total] = await Promise.all([source.list(window), source.count()]);
  return { items, total, page: request.page, size: request.size };
}
