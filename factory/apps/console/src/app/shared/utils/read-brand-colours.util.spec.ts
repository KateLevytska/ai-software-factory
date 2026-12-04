import { describe, it, expect } from 'vitest';
import { readBrandColours, expandHex } from './read-brand-colours.util';

describe('brandColours', () => {
  it('writes every colour as #rrggbb and marks the ones the person changed', () => {
    expect(expandHex('#A6B')).toBe('#aa66bb');
    expect(readBrandColours({ primary: '#A61B2B', accent: '#f90' }, { accent: '#C2410C' })).toEqual(
      [
        {
          name: 'primary',
          label: 'Main colour',
          proposed: '#a61b2b',
          value: '#a61b2b',
          changed: false,
        },
        { name: 'accent', label: 'accent', proposed: '#ff9900', value: '#c2410c', changed: true },
      ]
    );
  });

  it('names the page background in plain words: the owner changes it at the first approval', () => {
    expect(readBrandColours({ background: '#F7F7F7' }, { background: '#FFF8F0' })[0]).toEqual({
      name: 'background',
      label: 'Page background',
      proposed: '#f7f7f7',
      value: '#fff8f0',
      changed: true,
    });
  });
});
