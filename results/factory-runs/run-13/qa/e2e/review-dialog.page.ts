import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { MyBookingsPage } from './my-bookings.page.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { REVIEW_DIALOG_TEXT } from '../support/review-dialog.ts';
import { buildStarName, RATING_LOW_HINT } from '../support/other-fields-texts.ts';
import { createReview } from '../support/reviews.ts';
import type { ReviewStay } from '../support/review-dialog.ts';
import type { APIRequestContext } from '@playwright/test';

const OTHER_TAB_RATING = 5;
const CHOSEN_STAR = 3;
const REVIEW_PATH = /\/bookings\/[^/]+\/review$/;

/** The review dialog opened from a booking's card «Відгук»: the stars, the comment with its counter, «Надіслати». */
export class ReviewDialogPage {
  readonly dialog: Locator;
  readonly stars: Locator;
  readonly comment: Locator;
  readonly send: Locator;
  readonly apology: Locator;
  readonly photo: Locator;
  readonly conflict: Locator;
  readonly bookings: MyBookingsPage;

  constructor(private readonly page: Page) {
    this.dialog = page.getByRole('dialog', { name: JOURNEY_TEXT.reviewDialog });
    this.stars = this.dialog.getByRole('radio');
    this.comment = this.dialog.getByRole('textbox', { name: REVIEW_DIALOG_TEXT.commentLabel });
    this.send = this.dialog.getByRole('button', { name: JOURNEY_TEXT.reviewSend });
    this.apology = this.dialog.getByText(RATING_LOW_HINT);
    this.conflict = page.getByRole('dialog', { name: REVIEW_DIALOG_TEXT.conflictTitle });
    this.photo = this.dialog.getByRole('figure').getByRole('presentation');
    this.bookings = new MyBookingsPage(page);
  }

  /** Opens the past tab of My bookings and the dialog of the hotel's card. */
  async openFor(hotelName: string): Promise<void> {
    await this.bookings.open();
    await this.bookings.openTab(JOURNEY_TEXT.pastTab);
    await this.bookings.locateReviewButton(hotelName).click();
    await expect(this.dialog).toBeVisible();
  }

  /** The star with this number. */
  locateStar(star: number): Locator {
    return this.dialog.getByRole('radio', { name: buildStarName(star) });
  }

  /** Chooses a star and waits until it is the chosen one. */
  async chooseStar(star: number): Promise<void> {
    await this.locateStar(star).click();
    await expect(this.locateStar(star)).toBeChecked();
  }

  /** The counter under the comment, by its text. */
  locateCounter(text: string): Locator {
    return this.dialog.getByText(text, { exact: true });
  }

  /**
   * Opens the dialog, lets the booking be reviewed elsewhere (through the API, as another tab
   * would), then chooses a star and sends: the answer is the 409 of POST /bookings/{id}/review.
   */
  async sendAfterReviewElsewhere(api: APIRequestContext, stay: ReviewStay): Promise<Response> {
    await this.openFor(stay.stayRoom.hotel.name);
    await createReview(
      api,
      { token: stay.token, bookingId: stay.bookingId },
      { rating: OTHER_TAB_RATING }
    );
    await this.chooseStar(CHOSEN_STAR);
    return this.submit();
  }

  /** Presses «Надіслати» and returns the answer of POST /bookings/{id}/review. */
  async submit(): Promise<Response> {
    const answer = this.page.waitForResponse(
      response => response.request().method() === 'POST' && REVIEW_PATH.test(response.url())
    );
    await this.send.click();
    return answer;
  }
}
