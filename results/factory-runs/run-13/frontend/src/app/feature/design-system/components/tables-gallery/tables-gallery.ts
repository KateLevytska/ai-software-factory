import { STAFF_COLUMNS } from '@shared/models/staff-table.constants';
import { Component, signal } from '@angular/core';
import { DataTable } from '@shared/ui/data-table/data-table';
import { Badge } from '@shared/ui/badge/badge';
import { Pager } from '@shared/ui/pager/pager';
import { Tabs } from '@shared/ui/tabs/tabs';
import type { DataTableSort } from '@shared/models/data-table-sort.model';
import { SortDirection } from '@shared/models/sort-direction.enum';
import { findStaffCellTone } from '../../utils/find-staff-cell-tone.util';
import {
  PAGER_SAMPLES,
  TABLE_SAMPLES,
  TABLE_SAMPLE_TEXT,
  TAB_SAMPLES,
  type StaffSampleRow,
} from '../../models/table-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the tabs, the pager and the table: `ht-tabs` for each of its lists with another tab
 * chosen, `ht-pager` on its first and last page and over many pages, and `ht-data-table` in its four
 * looks. Each sample keeps its own state, so the tabs, the pages, the sort and the chosen rows work.
 */
@Component({
  selector: 'ht-tables-gallery',
  imports: [Badge, DataTable, GalleryCell, GallerySection, Pager, Tabs],
  templateUrl: './tables-gallery.html',
  host: { class: 'contents' },
})
export class TablesGallery {
  protected readonly text = TABLE_SAMPLE_TEXT;
  protected readonly columns = STAFF_COLUMNS;
  protected readonly tabs = TAB_SAMPLES.map(sample => ({
    ...sample,
    chosen: signal<string>(sample.value),
  }));
  protected readonly pagers = PAGER_SAMPLES.map(sample => ({
    ...sample,
    current: signal<number>(sample.page),
  }));
  protected readonly tables = TABLE_SAMPLES.map(sample => ({
    ...sample,
    chosen: signal<readonly string[]>(sample.selected),
    sort: signal<DataTableSort | null>({ key: 'name', direction: SortDirection.Ascending }),
    page: signal(1),
  }));
  protected readonly rowKey = (row: StaffSampleRow): string => row.id;
  protected readonly cellTone = findStaffCellTone;
  protected readonly rowLabel = (row: StaffSampleRow): string => row.name ?? row.email;
}
