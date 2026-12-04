// A page of a list: one query with LIMIT/OFFSET and one COUNT with the same filters, never paged in
// memory (BE-API-05).

export interface PageRequest {
  readonly page: number;
  readonly size: number;
}

export async function fetchPage<Row>(
  request: PageRequest,
  query: {
    readRows: (limit: number, offset: number) => Promise<Row[]>;
    readCount: () => Promise<{ count: string | number | bigint }>;
  }
): Promise<{ rows: Row[]; total: number }> {
  const [rows, total] = await Promise.all([
    query.readRows(request.size, request.page * request.size),
    query.readCount(),
  ]);
  return { rows, total: Number(total.count) };
}
