import { describe, it, expect } from 'vitest';
import { MosaicSpan } from '@shared/models/mosaic-span.enum';
import { chooseMosaicSpan } from './choose-mosaic-span.util';

describe('chooseMosaicSpan', () => {
  it('lays out two equal cards, then a narrow and a wide one', () => {
    expect([0, 1, 2, 3].map(chooseMosaicSpan)).toEqual([
      MosaicSpan.Half,
      MosaicSpan.Half,
      MosaicSpan.Narrow,
      MosaicSpan.Wide,
    ]);
  });

  it('repeats the rows for more cards', () => {
    expect(chooseMosaicSpan(4)).toBe(MosaicSpan.Half);
    expect(chooseMosaicSpan(7)).toBe(MosaicSpan.Wide);
  });
});
