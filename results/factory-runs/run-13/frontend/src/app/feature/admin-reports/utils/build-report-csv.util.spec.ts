import { describe, it, expect } from 'vitest';
import { buildReportCsv } from './build-report-csv.util';

const buildRow = (name: string, ...cells: string[]) => ({
  key: name,
  name,
  cells: cells.map(text => ({ text, muted: false })),
});

describe('buildReportCsv', () => {
  const splitLines = (csv: string): string[] => csv.replace('﻿', '').trimEnd().split('\r\n');

  it("F-37 AC-2: has the table's columns and one line per row with the same values", () => {
    const csv = buildReportCsv(
      ['Готель', 'Ночі'],
      [buildRow('Forest Lodge', '46'), buildRow('City', '9')]
    );
    expect(splitLines(csv)).toEqual(['Готель,Ночі', 'Forest Lodge,46', 'City,9']);
  });

  it.each(['=SUM(A1)', '+1', '-1', '@name'])(
    'F-37 AC-2: saves %s as text, with a leading apostrophe',
    value => {
      const [, data] = splitLines(buildReportCsv(['Готель'], [buildRow(value)]));
      expect(data).toBe(`'${value}`);
    }
  );

  it('F-37 AC-2: quotes a value with a comma or a quote and doubles the quote', () => {
    const [, data] = splitLines(
      buildReportCsv(['Готель', 'Виторг'], [buildRow('A, "B"', '101 200 ₴')])
    );
    expect(data).toBe('"A, ""B""",101 200 ₴');
  });

  it('F-37 AC-2: starts with the byte order mark so a spreadsheet reads Cyrillic', () => {
    expect(buildReportCsv(['Готель'], []).startsWith('﻿')).toBe(true);
  });
});
