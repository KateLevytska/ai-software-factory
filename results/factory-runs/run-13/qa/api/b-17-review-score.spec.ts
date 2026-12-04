import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus } from '../support/http.ts';
import {
  createReviews,
  readListScore,
  readPageScore,
  type ReviewBody,
} from '../support/reviews.ts';

/** The two places a hotel shows its score: its own page and its item of the search list. */
const SURFACES = [
  { name: 'the hotel details', readScore: readPageScore },
  { name: 'the item of the hotels list', readScore: readListScore },
];

/** Reviews of one hotel and the score they give: the mean on one decimal, and how many carry stars. */
const SCORE_ROWS: {
  name: string;
  reviews: ReviewBody[];
  score: number | null;
  count: number | null;
}[] = [
  { name: 'no review', reviews: [], score: null, count: null },
  { name: 'stars 5 and 4', reviews: [{ rating: 5 }, { rating: 4 }], score: 4.5, count: 2 },
  {
    name: 'stars 5, 5 and 4 (4.666… rounds up)',
    reviews: [{ rating: 5 }, { rating: 5 }, { rating: 4 }],
    score: 4.7,
    count: 3,
  },
  {
    name: 'stars 5, 4 and 4 (4.333… rounds down)',
    reviews: [{ rating: 5 }, { rating: 4 }, { rating: 4 }],
    score: 4.3,
    count: 3,
  },
  {
    name: 'stars 5 and 4 and a review with a comment only',
    reviews: [{ rating: 5 }, { rating: 4 }, { comment: 'A comment without stars' }],
    score: 4.5,
    count: 2,
  },
  {
    name: 'a comment only (no stars at all)',
    reviews: [{ comment: 'A comment without stars' }],
    score: null,
    count: null,
  },
  {
    name: 'stars and a comment together',
    reviews: [{ rating: 3, comment: 'Average' }, { rating: 5 }],
    score: 4,
    count: 2,
  },
];

for (const surface of SURFACES) {
  for (const row of SCORE_ROWS) {
    test(`B-17 AC-5: ${surface.name} shows score ${row.score} and count ${row.count} for ${row.name} @BKG-REV-001`, async ({
      api,
      customer,
      stayRoom,
    }) => {
      await createReviews(api, { stayRoom, customer }, row.reviews);

      const shown = await surface.readScore(api, stayRoom.hotel.id);

      expect(shown.response.status()).toBe(HttpStatus.Ok);
      expect({ score: shown.score, reviewCount: shown.reviewCount }).toEqual({
        score: row.score,
        reviewCount: row.count,
      });
    });
  }
}
