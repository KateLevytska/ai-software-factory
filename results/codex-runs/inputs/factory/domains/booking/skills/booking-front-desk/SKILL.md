---
name: booking-front-desk
description: Applies the front desk rule of the booking domain - the bookings of the staff member's own locations with a filter, cards saying whom each booking is for (a customer or a visitor), confirm, ask to call, reject with a reason, change and cancel by the owner's rules, and bookings created for customers or visitors - in the contract, the server, the receptionist's page and the tests. Use when a task builds or verifies what staff do with bookings.
metadata:
  rules: BKG-DESK-001
  layers: frontend, backend, qa
---

# The front desk's bookings

Domain rules: BKG-DESK-001, with BKG-AUTH-001 (the location), BKG-LC-001 (the states), BKG-LC-002 (a change), BKG-NTF-001 (who is notified). Factory default: DEF-UI-08 (skill `factory-defaults`). Reference: `reference-frontend` `reservations-page` of a waiter.

## Contract

- `GET /desk/bookings?checkIn=&checkOut=&hotelId=&roomId=&status=&query=&page=&size=` (staff only): the bookings of the staff member's locations — every one without a period (`domain.desk.defaultPeriod`: `none`; `checkIn` and `checkOut` both or neither), those whose stay overlaps it with one — and of one of them with `hotelId` (another location → 404), nearest check-in first, `size` 1–50, `domain.pages.desk` by default → `{ items: DeskBooking[], total, page, size }`.
- `DeskBooking`: `id`, `hotelId`, `hotelName`, `checkIn`, `checkOut`, `nights`, `roomName`, `roomCategory`, `guests`, `status`, `reason`, `guest` — `{ kind: 'CUSTOMER', firstName, lastName }` or `{ kind: 'VISITOR', firstName, lastName, phone }` (`GuestKind` is a closed enum) —, `canChange` (the window of BKG-LC-002).
- `POST /desk/bookings/{id}/confirm`, `…/request-call`, `…/reject` with `{ reason }` (1–`fields.longTextMaxLength` characters, required) → the booking; another state → 409 with the rule id.
- `PUT /desk/bookings/{id}` (the owner's change, the location fixed, the state kept) and `POST /desk/bookings/{id}/cancel` — the rules of BKG-LC-002; each notifies the owner (BKG-NTF-001).
- `POST /desk/bookings` with `roomId`, `checkIn`, `checkOut`, `guests` and either `customerEmail` or `visitor: { firstName, lastName, phone }` → 201, `CONFIRMED`; an unknown customer e-mail → 422 at `customerEmail`.
- `GET /desk/rooms?hotelId=` → the rooms of one of the staff member's locations, for the filter and the form; `GET /me` names the staff member's locations (`hotels[]`).
- `GET /desk/bookings/{id}` → one booking of the staff member's locations (the target of a notification, BKG-NTF-001; another location → 404).

## Server

- Every query filters by the staff member's locations (BE-SEC-02; `receptionist_hotels`: one location or several per receptionist, `domain.staff.hotelsPerReceptionist`): another location's booking is 404.
- A change by staff keeps the booking's location: a room of another location, theirs or not → 403 naming BKG-DESK-001.
- A booking has exactly one of `owner_id` or a visitor's name and phone (`ck_bookings_guest`); `created_by` is the staff member.
- Each state change writes its event (BKG-EVT-001); a visitor's booking has no recipient (BKG-NTF-001).

## Client

- The page of pattern `staff-desk`: the filter (`tpl-date-range-field` with past dates allowed and nothing chosen at first — every booking until a period is chosen —, the location for one who serves several, the room, the states, a search), "N bookings for 12–15 December", "Create", a grid of `RecordCard`s (`tpl-record-grid`) — the state on its own line above the content, the location (for one who serves several), the period and nights, the room, the guests, "Customer Kateryna Koval" or "Visitor Ivan Petrenko" with the phone on its own line and its own icon; the cards of a row are one height; on phones the actions are full width, one under another.
- Actions by state: `REQUESTED` → Confirm, and "Reject with a reason" and "Ask to call" in the card's "⋯" menu (`p-menu`); `NEEDS_CALL` → Confirm and "Reject with a reason"; `CONFIRMED` or `NEEDS_CALL` while `canChange` → Cancel and Change (the customer's cascading form, `tpl-cascade-form`, opened filled with the booking's guests, dates and room, the location fixed); other states → none. A confirmed booking has no Reject. Each action — Confirm, Ask to call, Reject, Change, Cancel — asks first (DEF-UI-14); Reject's dialog is where its reason is typed.
- A new booking notification (`tpl-notification-bell`) reloads the list; opening one shows its booking (`GET /desk/bookings/{id}`) in its details dialog.
- Create a booking: a dialog with Visitor / Customer (`p-selectbutton`, as the reference's radio), then the visitor's first and last name and phone (DEF-ACC-06, DEF-ACC-10) or the customer's e-mail, then the cascade without the location.

## QA

The scenarios of BKG-DESK-001: only the own locations (a receptionist of two), every booking without a period, the filter, each action by state and its notification, a rejection without a reason → 422, a booking for a visitor and for a customer, a change outside the window, a change to another location → 403, another location's booking → 404, a notification's booking opens; in the browser, the actions shown by state and the creation dialog.
