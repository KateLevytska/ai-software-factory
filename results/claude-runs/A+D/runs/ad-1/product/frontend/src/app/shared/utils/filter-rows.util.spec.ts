import { describe, it, expect } from 'vitest';
import { filterRows } from './filter-rows.util';
import { DataRow } from '../models/data-row.model';

const ROWS: DataRow[] = [
  { id: '1', name: 'Олена Іваненко', status: 'Активний' },
  { id: '2', name: 'Петро Коваль', status: 'Заблокований' },
];

describe('filterRows', () => {
  it('keeps every row without a query or statuses', () => {
    expect(filterRows(ROWS, { query: '', statuses: [] }, 'status')).toHaveLength(2);
  });

  it('finds words in any column, in any case', () => {
    expect(
      filterRows(ROWS, { query: 'КОВАЛЬ', statuses: [] }, 'status').map(row => row.id)
    ).toEqual(['2']);
  });

  it('keeps only the chosen statuses', () => {
    expect(
      filterRows(ROWS, { query: '', statuses: ['Активний'] }, 'status').map(row => row.id)
    ).toEqual(['1']);
  });
});
