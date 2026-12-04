import { describe, it, expect } from 'vitest';
import { DataTableCellTone } from '@shared/models/data-table-cell-tone.enum';
import { StaffColumn } from '@shared/models/staff-column.enum';
import { STAFF_COLUMNS } from '@shared/models/staff-table.constants';
import type { StaffRowViewModel } from '../models/staff.model';
import { findAccountCellTone } from './find-account-cell-tone.util';

const ROW = { hasName: true } as StaffRowViewModel;
const findColumn = (key: StaffColumn) => STAFF_COLUMNS.find(column => column.key === key)!;

describe('findAccountCellTone', () => {
  it('F-36 AC-1: the badge keeps its own colour, the dates are secondary, the words are the text colour', () => {
    expect(findAccountCellTone(ROW, findColumn(StaffColumn.Status))).toBe(DataTableCellTone.Plain);
    expect(findAccountCellTone(ROW, findColumn(StaffColumn.CreatedAt))).toBe(
      DataTableCellTone.Secondary
    );
    expect(findAccountCellTone(ROW, findColumn(StaffColumn.Email))).toBe(DataTableCellTone.Default);
  });

  it('F-36 AC-1: a name not yet given is secondary', () => {
    expect(
      findAccountCellTone({ hasName: false } as StaffRowViewModel, findColumn(StaffColumn.Name))
    ).toBe(DataTableCellTone.Secondary);
  });
});
