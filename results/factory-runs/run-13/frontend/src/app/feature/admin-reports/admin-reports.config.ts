/** Settings of the reports page (FE-STRUCT-11). */
export const ADMIN_REPORTS_CONFIG = {
  /** The hotels offered in the hotel field: one page of the API's longest list. */
  hotelOptionsSize: 100,
  /** The CSV's cells are separated by this, its lines by `lineBreak`. */
  csvSeparator: ',',
  csvLineBreak: '\r\n',
  /** Written first so that a spreadsheet reads the file as UTF-8 (Cyrillic). */
  csvByteOrderMark: '﻿',
} as const;
