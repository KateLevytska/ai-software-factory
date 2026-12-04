import { describe, it, expect } from 'vitest';
import { buildPaletteChange } from './build-palette-change.util';

describe('buildPaletteChange', () => {
  it('keeps only the changed colours', () => {
    const colours = [
      { name: 'primary', value: '#123456', changed: true },
      { name: 'accent', value: '#abcdef', changed: false },
    ];
    expect(buildPaletteChange(colours)).toEqual({ primary: '#123456' });
  });
});
