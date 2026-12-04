import { describe, it, expect } from 'vitest';
import { DataTableCellTone } from '@shared/models/data-table-cell-tone.enum';
import { STAFF_COLUMNS } from '@shared/models/staff-table.constants';
import { STAFF_SAMPLE_ROWS } from '../models/table-samples.constants';
import { findStaffCellTone } from './find-staff-cell-tone.util';

const findTone = (rowIndex: number, key: string): DataTableCellTone =>
  findStaffCellTone(
    STAFF_SAMPLE_ROWS[rowIndex],
    STAFF_COLUMNS.find(column => column.key === key)!
  );

describe('findStaffCellTone', () => {
  it('F-09 AC-1: draws the status without a colour of its own and the dates in the secondary colour', () => {
    expect(findTone(0, 'status')).toBe(DataTableCellTone.Plain);
    expect(findTone(0, 'createdAt')).toBe(DataTableCellTone.Secondary);
    expect(findTone(0, 'lastSignIn')).toBe(DataTableCellTone.Secondary);
  });

  it('F-09 AC-1: draws a missing name or hotel in the secondary colour and a present one in the text colour', () => {
    expect(findTone(3, 'name')).toBe(DataTableCellTone.Secondary);
    expect(findTone(0, 'hotel')).toBe(DataTableCellTone.Secondary);
    expect(findTone(1, 'name')).toBe(DataTableCellTone.Default);
    expect(findTone(1, 'hotel')).toBe(DataTableCellTone.Default);
  });

  it('F-09 AC-1: draws the e-mail and the role in the text colour', () => {
    expect(findTone(1, 'email')).toBe(DataTableCellTone.Default);
    expect(findTone(1, 'role')).toBe(DataTableCellTone.Default);
  });
});
