import { describe, it, expect } from 'vitest';
import { findScoreWord } from './find-score-word.util';

describe('findScoreWord', () => {
  it('F-19 AC-3: words each score by the first step it reaches', () => {
    expect(findScoreWord(5)).toBe('Чудово');
    expect(findScoreWord(4.5)).toBe('Чудово');
    expect(findScoreWord(4.4)).toBe('Дуже добре');
    expect(findScoreWord(3)).toBe('Добре');
    expect(findScoreWord(1.2)).toBe('Задовільно');
  });
});
