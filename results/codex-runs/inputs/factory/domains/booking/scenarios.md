# Typical scenarios — `booking` v0.1.0

Reusable user scenarios with acceptance-criteria templates. The Product Analyst copies and adapts them into a product's Task Specifications; `{…}` are product terms from the Project's domain mapping.

## S-01 Search availability

As a visitor I choose a period and a party size and see the {resources} I can book.

- AC: only {resources} with capacity ≥ party size and no active booking overlapping the period are listed (BKG-INV-001, BKG-INV-002).
- AC: an invalid period (end ≤ start, outside the booking window) is rejected before searching, with an explanation (BKG-INV-003).
- AC: dates are shown and interpreted in the location time zone (BKG-INV-004).
- AC: an empty result says so and suggests changing the period.

## S-02 Book

As a signed-in user I book an available {resource} for a period.

- AC: the booking is created in the first active state and appears in "my bookings".
- AC: if the period was taken meanwhile, the user sees a conflict message and the search is refreshed (BKG-INV-001).

## S-03 Change or cancel my booking

- AC: only my non-terminal bookings offer change and cancel (BKG-LC-001, BKG-AUTH-001).
- AC: a change is validated like a new booking (BKG-INV-001 … 003).
- AC: after cancelling, the period is available again.

## S-04 Staff books for a guest

- AC: staff can book only within their assignment; the booking belongs to the guest (BKG-AUTH-001).

## S-05 Review

- AC: the review action appears only on a completed booking without a review, and "Review left" replaces it once sent (BKG-REV-001).

## S-10 Notifications

As a signed-in user I learn of changes to the bookings that concern me without reloading a list.

- AC: a new, changed or cancelled booking notifies the staff of its location; a confirmation, a request to call or a rejection notifies its owner, a rejection with its reason (BKG-NTF-001).
- AC: the bell shows the unread count; the list shows the newest first, each with its type in words, the {resource}, the period and its time (BKG-NTF-001).
- AC: a notification opens its booking and is then read; "read all" clears the count (BKG-NTF-001).
- AC: a retried event never notifies twice (BKG-EVT-001, BKG-NTF-001).
