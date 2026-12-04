import { describe, it, expect } from 'vitest';
import { buildReviewRequest } from './build-review-request.util';

describe('buildReviewRequest', () => {
  it('F-27 AC-3: sends the stars alone @BKG-REV-001', () => {
    expect(buildReviewRequest({ rating: 4, comment: '   ' })).toEqual({ rating: 4 });
  });

  it('F-27 AC-3: sends the trimmed comment alone @BKG-REV-001', () => {
    expect(buildReviewRequest({ rating: null, comment: '  Тихо й чисто ' })).toEqual({
      comment: 'Тихо й чисто',
    });
  });

  it('F-27 AC-3: sends both when both are filled in @BKG-REV-001', () => {
    expect(buildReviewRequest({ rating: 2, comment: 'Шумно' })).toEqual({
      rating: 2,
      comment: 'Шумно',
    });
  });
});
