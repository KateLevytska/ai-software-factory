# Glossary — `booking` v0.1.0

Generic terms of the domain. A product maps each term to its own words in its Project layer (for the hotel product: `factory/projects/hotel-booking/domain-mapping.md`). Use exactly these terms in rules, tasks and acceptance criteria.

| Term                   | Meaning                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Resource**           | A thing that can be booked and cannot be used by two bookings at once (a table, a room, a court).                                  |
| **Resource type**      | A class of interchangeable resources with the same capacity and price rules.                                                       |
| **Unit**               | The smallest bookable piece of time for a resource (a slot, a night, an hour).                                                     |
| **Period**             | A half-open interval `[start, end)` of whole units. `end` is exclusive: a period ending at T and one starting at T do not overlap. |
| **Availability**       | The set of periods in which a resource has no active booking and is open for booking.                                              |
| **Booking**            | A claim of one resource for one period by one party, with a lifecycle state.                                                       |
| **Active booking**     | A booking in a non-terminal state that holds its period (see BKG-LC-001).                                                          |
| **Party size**         | Number of people the booking is for; bounded by the resource capacity.                                                             |
| **Owner**              | The registered user the booking belongs to.                                                                                        |
| **Guest**              | The person the booking is for; may be the owner or someone a staff member books for.                                               |
| **Staff**              | A user who manages bookings of others within their assignment.                                                                     |
| **Booking window**     | The earliest and latest start a new booking may have relative to today in the location time zone.                                  |
| **Location time zone** | The time zone of the place where the resource is; all local dates and times are interpreted in it.                                 |
| **Review**             | Feedback on a completed booking (BKG-REV-001).                                                                                     |
