import { describe, it, expect } from 'vitest';
import { buildSentReview } from './build-sent-review.util';

describe('buildSentReview', () => {
  it('F-27 AC-3: names the stars as text and keeps the comment as typed @BKG-REV-001', () => {
    expect(buildSentReview({ rating: 4, comment: ' Тихо ' })).toEqual({
      rating: '4',
      comment: ' Тихо ',
    });
  });

  it('F-27 AC-3: leaves the stars out when none were chosen @BKG-REV-001', () => {
    expect(buildSentReview({ rating: null, comment: 'Тихо' })).toEqual({ comment: 'Тихо' });
  });
});
