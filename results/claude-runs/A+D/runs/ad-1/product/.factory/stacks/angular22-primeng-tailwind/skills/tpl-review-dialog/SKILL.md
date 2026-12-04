---
name: tpl-review-dialog
description: Scaffolds the review dialog on the angular22-primeng-tailwind stack (pattern account-profile, reference-frontend feedback dialog) - the reviewed item with its photo, place and score, PrimeNG stars (`fields.ratingMax` of them) with "N/max", an apology at a low rating, an optional comment with its counter and Send. Use when a task lets a user review a completed stay or a similar experience.
---

# Review dialog

Rules: FE-FORM-01, FE-PRIME-04, FE-UI-01, FE-TEXT-01, FE-PERF-05. Domain: BKG-REV-001. Factory default: DEF-UI-05 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-review-dialog --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-review-dialog"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/review-dialog/   ReviewDialog: [(visible)], subject, texts, sending; (submitted) ReviewDraft; Send enabled
                      once there are stars or a comment; closing resets the draft
  ui/cover-photo/     CoverPhoto (shared: written once, kept)
  models/             ReviewSubject, ReviewDraft, ReviewDialogTexts
  config/             REVIEW_CONFIG (`fields.ratingMax` stars, a low rating ≤ 2, a comment ≤ `domain.reviews.commentMaxLength`)
```

## Requires

The colour tokens `scrim`, `primary`, `text-secondary`; the icon `star-fill`.

## A stay's review (domain booking, skill `booking-status-display`)

```html
<acme-review-dialog [(visible)]="reviewOpen" [subject]="reviewed()" [texts]="text.review" [sending]="sending()" (submitted)="sendReview($event)" />
```

```ts
protected async sendReview(review: ReviewDraft): Promise<void> {
  // POST /bookings/{id}/review; then toast "Дякуємо за відгук", close, reload the bookings
}
```

- Both the stars and the comment are optional, not both empty (BKG-REV-001); no stars is sent as `rating: null`, never 0.
- At 1–2 stars the dialog apologises and asks what went wrong; the comment stays optional.
- After a successful send: a success toast, the dialog closes, the booking card shows "Review left" with a check instead of "Review" — text, not a control. A review is never edited.
- 409 (a review already exists): the toast says so and the card is reloaded.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
