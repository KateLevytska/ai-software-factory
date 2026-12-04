# Features of a booking product — the owner's choice

What a product of this domain does by default. Before the specification the analyst shows the optional ones to the owner; each can be kept, removed or kept with a change. The owner's choice is binding for every agent: a removed feature has no use case, rule, role, screen, task or test, and no agent adds it back. The core cannot be removed.

| Id      | Feature                                        | Scenarios | Rules                        | Roles and screens                                                               | Needs   | Removable                                    |
| ------- | ---------------------------------------------- | --------- | ---------------------------- | ------------------------------------------------------------------------------- | ------- | -------------------------------------------- |
| FEAT-01 | Search and the catalog of resources            | S-01      | BKG-RES-002, BKG-INV-003/004 | guest, customer; the list of resources                                          | —       | core                                         |
| FEAT-02 | A resource's page and its free units           | S-01      | BKG-RES-001, BKG-INV-001/002 | the resource's page                                                             | FEAT-01 | core                                         |
| FEAT-03 | Booking online                                 | S-02      | BKG-LC-001, BKG-AUTH-001     | customer; sign-in and registration                                              | FEAT-02 | core                                         |
| FEAT-04 | My bookings                                    | S-02      | BKG-AUTH-001                 | customer; My bookings                                                           | FEAT-03 | core                                         |
| FEAT-05 | Change and cancel one's own booking            | S-03      | BKG-LC-002                   | customer; the change and cancel actions                                         | FEAT-04 | yes                                          |
| FEAT-06 | Reviews and the score of a resource            | S-05      | BKG-REV-001                  | customer; the review form, the score, sort by score                             | FEAT-04 | yes                                          |
| FEAT-07 | Front desk (receptionist)                      | S-04      | BKG-DESK-001                 | receptionist; the front desk, booking for a guest, confirm, reject, ask to call | FEAT-03 | yes (a small chain may have no receptionist) |
| FEAT-08 | Staff accounts                                 | —         | BKG-STAFF-001                | admin; the staff page                                                           | —       | yes (without FEAT-07 it manages admins only) |
| FEAT-09 | Reports                                        | —         | BKG-RPT-001                  | admin; the reports page                                                         | FEAT-03 | yes                                          |
| FEAT-10 | Notifications                                  | S-10      | BKG-EVT-001, BKG-NTF-001     | e-mails and the bell                                                            | FEAT-03 | yes                                          |
| FEAT-11 | Popular resources on the home page             | —         | BKG-HOME-001                 | the home page's showcase                                                        | FEAT-03 | yes                                          |
| FEAT-12 | Profile with photo, e-mail and password change | —         | BKG-AUTH-002/003             | customer; the profile page                                                      | FEAT-03 | yes (keeps sign-out)                         |
| FEAT-13 | The admin's hotels and rooms                   | —         | BKG-RES-003                  | admin; the hotels and rooms pages                                               | FEAT-02 | core                                         |

## How the analyst asks

One question per removable feature, in this order, with the options `Keep`, `Remove` and `Keep with a change` (its text is the change), naming what goes with it ("Remove: no review form, no score on the cards, no sort by score"). A feature whose `Needs` is removed is removed with it, and the question says so. The answers go into the specification: removed features in "Out of scope", changed ones in their use cases.
