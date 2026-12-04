import { describe, it, expect } from 'vitest';
import { groupSelectOptions } from './group-select-options.util';

describe('groupSelectOptions', () => {
  it('F-04 AC-1: lists the options under their headings in the order the headings first appear', () => {
    const groups = groupSelectOptions([
      { value: 'l', label: 'Львів', group: 'Міста' },
      { value: 'h', label: 'Forest Lodge', group: 'Готелі' },
      { value: 'y', label: 'Яремче', group: 'Міста' },
    ]);
    expect(groups.map(group => group.label)).toEqual(['Міста', 'Готелі']);
    expect(groups[0]?.items.map(option => option.value)).toEqual(['l', 'y']);
    expect(groups[1]?.items.map(option => option.value)).toEqual(['h']);
  });

  it('F-04 AC-1: keeps an option with no group under an empty heading', () => {
    expect(groupSelectOptions([{ value: 'a', label: 'A' }])).toEqual([
      { label: '', items: [{ value: 'a', label: 'A' }] },
    ]);
  });
});
