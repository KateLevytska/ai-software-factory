import { describe, it, expect } from 'vitest';
import { FontCategory, type BrandFontOption } from '@contracts';
import { toFontStacks } from './to-font-stacks.util';

const OPTIONS: readonly BrandFontOption[] = [
  { family: 'Lora', category: FontCategory.Serif, stack: "'Lora', ui-serif, Georgia, serif" },
];

describe('toFontStacks', () => {
  it('gives a family of the list its stack, and keeps a value the list does not have', () => {
    expect(toFontStacks({ heading: 'lora', body: 'Comic Sans MS' }, OPTIONS)).toEqual({
      heading: "'Lora', ui-serif, Georgia, serif",
      body: 'Comic Sans MS',
    });
  });
});
