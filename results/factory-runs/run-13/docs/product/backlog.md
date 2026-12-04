# Backlog

Built on `docs/product/specification.md` and `contracts/openapi.yaml`. The acceptance criteria, the UI briefs and the full descriptions of the tasks are in the backlog data of the approval; this page shows the plan. Values are named by their variable's path.

## Order

1. Backend: schema → sign-in → test support → photos → the admin's hotels and rooms → public hotels → bookings → front desk → notifications → staff and reports. The admin's hotels come early: without them no other task has data to be checked with.
2. Design: the design system, then the screen designs one after another. A person approves each (gate `screen-design`).
3. Frontend: theme and shell (gate `theme`), the session; after the last screen design the components (F-03 … F-13, one after another), then the screens.
4. QA checks every task on its own. Q-01 prepares the signed-in roles; Q-02 … Q-04 are journeys across tasks.

## Backend

| Id | Task | Kind | Waits for | Use cases | Operations |
| --- | --- | --- | --- | --- | --- |
| B-01 | Database schema | Schema change | — | — | — |
| B-02 | Sign-in, sessions and roles | Write endpoint | B-01 | UC-5 | `POST /auth/sign-in`, `POST /auth/refresh`, `POST /auth/sign-out`, `POST /test/users`, `DELETE /test/sign-in-lockouts` |
| B-03 | Test clock and test cleanup | Write endpoint | B-02 | — | `PUT`, `DELETE /test/clock`, `POST /test/cleanup`, `POST /test/sweep` |
| B-04 | Registration with e-mail codes | Write endpoint | B-03 | UC-4 | `POST /auth/registrations`, `…/code`, `…/confirm`, `GET /test/emails` |
| B-05 | Password reset | Write endpoint | B-04 | UC-6 | `POST /auth/password-resets`, `…/confirm` |
| B-06 | Photo storage and upload | Write endpoint | B-03 | UC-19, UC-20 | `GET /photos/{photoId}/{size}`, `POST /admin/photos`, `PUT /admin/photos/{photoId}/renditions/{size}` |
| B-07 | Own profile, photo and password | Write endpoint | B-06 | UC-12, UC-5 | `GET`, `PUT /me`, `PUT /me/photo`, `PUT /me/password` |
| B-08 | Change of the own e-mail | Write endpoint | B-04, B-07 | UC-12 | `POST /me/email-change`, `…/confirm` |
| B-09 | Hotels of the admin | Write endpoint | B-06 | UC-19 | `GET`, `POST /admin/hotels`, `GET`, `PUT /admin/hotels/{hotelId}`, `GET /admin/receptionists`, `POST /test/map-links` |
| B-10 | Rooms of the admin | Write endpoint | B-09 | UC-20 | `GET`, `POST /admin/hotels/{hotelId}/rooms`, `GET`, `PUT /admin/rooms/{roomId}` |
| B-11 | Hotel page and free rooms | Read endpoint | B-10 | UC-3 | `GET /hotels/{hotelId}`, `GET /hotels/{hotelId}/rooms`, `POST /test/bookings` |
| B-12 | Search of hotels and destinations | Read endpoint | B-11 | UC-2, UC-9 | `GET /hotels`, `GET /destinations` |
| B-13 | Popular hotels | Read endpoint | B-12 | UC-1 | `GET /hotels/popular` |
| B-14 | Book a stay | Write endpoint | B-07, B-11 | UC-7, UC-8 | `POST /bookings`, `GET /bookings/{bookingId}` |
| B-15 | List of the customer's bookings | Read endpoint | B-14 | UC-8 | `GET /bookings` |
| B-16 | Change and cancel by the customer | Write endpoint | B-15 | UC-9, UC-10 | `PUT /bookings/{bookingId}`, `GET …/available-hotels`, `GET …/available-rooms`, `POST …/cancel` |
| B-17 | Review of a stay | Write endpoint | B-12, B-15 | UC-11, UC-3 | `POST /bookings/{bookingId}/review` |
| B-18 | Bookings of the front desk | Read endpoint | B-15 | UC-15 | `GET /desk/hotels`, `GET /desk/bookings`, `GET /desk/bookings/{bookingId}` |
| B-19 | Answers of the front desk | Write endpoint | B-18 | UC-16 | `POST /desk/bookings/{bookingId}/confirm`, `…/request-call`, `…/reject` |
| B-20 | Change and cancel at the front desk | Write endpoint | B-16, B-19 | UC-17 | `PUT /desk/bookings/{bookingId}`, `GET …/available-rooms`, `POST …/cancel` |
| B-21 | Booking made at the front desk | Write endpoint | B-18 | UC-18 | `POST /desk/bookings` |
| B-22 | Notifications and the delivery worker | Write endpoint | B-04, B-20, B-21 | UC-13, UC-14, UC-18 | `GET /notifications`, `…/unread`, `POST …/{notificationId}/read`, `…/read-all`, `POST /test/delivery-failures` |
| B-23 | Delete hotels and rooms | Write endpoint | B-13, B-18 | UC-19, UC-20 | `DELETE /admin/hotels/{hotelId}`, `DELETE /admin/rooms/{roomId}` |
| B-24 | Add staff and accept invitations | Write endpoint | B-04, B-09 | UC-21 | `GET`, `POST /admin/staff`, `POST /auth/invitations/code`, `…/accept` |
| B-25 | Block, unblock and archive staff | Write endpoint | B-24 | UC-21, UC-6 | `POST /admin/staff/block`, `…/unblock`, `…/archive` |
| B-26 | Reports | Read endpoint | B-17, B-20, B-21, B-23, B-25 | UC-22 | `GET /admin/reports/staff`, `GET /admin/reports/hotels` |

## Design

| Id | Task | Kind | Waits for | Gate |
| --- | --- | --- | --- | --- |
| D-02 | Design system | Design system | — | screen-design |
| D-03 | Sign-in, registration, reset, invitation | Screen design | D-02 | screen-design |
| D-04 | Home page, header, notifications | Screen design | D-03 | screen-design |
| D-05 | Hotels list | Screen design | D-04 | screen-design |
| D-06 | Hotel page and booking | Screen design | D-05 | screen-design |
| D-07 | Profile, my bookings, review | Screen design | D-06 | screen-design |
| D-08 | Front desk | Screen design | D-07 | screen-design |
| D-09 | Hotels and rooms of the admin | Screen design | D-08 | screen-design |
| D-10 | Staff and reports | Screen design | D-09 | screen-design |

## Frontend

| Id | Task | Kind | Waits for | Use cases |
| --- | --- | --- | --- | --- |
| F-01 | Theme and layout shell (gate `theme`) | Theme, tokens, layout shell | — | UC-1 |
| F-02 | Session, guards and account checks | HTTP plumbing (auth, refresh, errors) | B-02, F-01 | UC-5 |
| F-03 | Components: buttons and text fields | Design system build | D-10, F-01 | — |
| F-04 | Components: select and date fields | Design system build | F-03 | — |
| F-05 | Components: other fields | Design system build | F-04 | — |
| F-06 | Components: page frame | Design system build | F-05 | — |
| F-07 | Components: header and menus | Design system build | F-06 | — |
| F-08 | Components: cards | Design system build | F-07 | — |
| F-09 | Components: tabs, pager, table | Design system build | F-08 | — |
| F-10 | Components: search and states | Design system build | F-09 | — |
| F-11 | Components: dialogs and toasts | Design system build | F-10 | — |
| F-12 | Components: photos | Design system build | F-11 | — |
| F-13 | Components: popovers and the rest | Design system build | F-12 | — |
| F-14 | Sign-in page | New routed screen | D-03, F-02, F-13 | UC-5 |
| F-15 | Header of the signed-in user | Route, guard or role-based UI | D-04, B-07, F-14 | UC-1, UC-5 |
| F-16 | Registration page | New routed screen | D-03, B-04, F-14, F-13 | UC-4 |
| F-17 | Password reset page | New routed screen | D-03, B-05, F-16, F-13 | UC-6 |
| F-18 | Invitation page | New routed screen | D-03, B-24, F-16, F-13 | UC-21 |
| F-19 | Hotels list | New routed screen | D-05, B-12, F-13 | UC-2 |
| F-20 | Home page | New routed screen | D-04, B-13, F-19, F-13 | UC-1 |
| F-21 | Hotel page | New routed screen | D-06, B-11, B-17, F-19, F-13 | UC-3, UC-11 |
| F-22 | Book a room | Dialog | D-06, B-14, F-15, F-16, F-21, F-13 | UC-3, UC-7 |
| F-23 | Profile page | New routed screen | D-07, B-07, F-15, F-13 | UC-12 |
| F-24 | Change of e-mail dialog | Dialog | D-07, B-08, F-16, F-23, F-13 | UC-12 |
| F-25 | My bookings | List with filters and cards | D-07, B-15, F-19, F-23, F-13 | UC-8 |
| F-26 | Change and cancel my booking | Cascading form | D-07, B-12, B-16, F-25, F-13 | UC-9, UC-10 |
| F-27 | Review dialog | Dialog | D-07, B-17, F-26, F-13 | UC-11 |
| F-28 | Notifications bell | Notifications | D-04, B-22, F-25, F-29, F-13 | UC-13, UC-14 |
| F-29 | Front desk list | New routed screen | D-08, B-18, F-15, F-19, F-13 | UC-15 |
| F-30 | Answer a booking | Dialog | D-08, B-19, F-29, F-13 | UC-16 |
| F-31 | Change and cancel at the desk | Cascading form | D-08, B-20, F-26, F-30, F-13 | UC-17 |
| F-32 | Create a booking at the desk | Form | D-08, B-21, F-31, F-13 | UC-18 |
| F-33 | Hotels list of the admin | New routed screen | D-09, B-09, B-23, F-15, F-13 | UC-19 |
| F-34 | Hotel form | New routed screen | D-09, B-06, B-09, F-33, F-13 | UC-19 |
| F-35 | Rooms of a hotel | New routed screen | D-09, B-10, B-23, F-19, F-34, F-13 | UC-20 |
| F-36 | Staff page | New routed screen | D-10, B-24, B-25, F-15, F-13 | UC-21 |
| F-37 | Reports page | New routed screen | D-10, B-09, B-26, F-15, F-19, F-13 | UC-22 |

## QA

| Id | Task | Kind | Waits for | Verifies |
| --- | --- | --- | --- | --- |
| Q-01 | Role sessions | Role sessions | B-02, B-09, F-14 | — |
| Q-02 | Journey of a customer | User journey | the tasks it verifies | F-16, F-19, F-21, F-22, F-25, F-26, F-27, B-12, B-14, B-16, B-17 |
| Q-03 | Journey of the front desk | User journey | the tasks it verifies | F-22, F-28, F-29, F-30, F-31, F-32, B-19, B-20, B-21, B-22 |
| Q-04 | Journey of an admin | User journey | the tasks it verifies | F-18, F-21, F-33, F-34, F-35, F-36, F-37, B-23, B-24, B-25, B-26 |

## Shared code: one owner

The owners are those of `docs/architecture/architecture.md`, with these differences, because the admin's tasks come first.

| Block | Owner |
| --- | --- |
| Server: page of a list, part-of-text search (`core/page.ts`) | B-09 |
| Server: money (`core/money.ts`) | B-10 |
| Server: check of a stay, nights, price of a stay, free rooms | B-11 |
| Server: popularity | B-12 |
| Server: derived state, state machine, change window, outbox | B-14 |
| Client: session, guards, validators of accounts | F-02 |
| Client: code step | F-16 |
| Client: rules and words of a stay, price formatter | F-19 |
| Client: cascading form of a change | F-26 |
| Client: photos upload, question before leaving | F-34 |
