# Decision sheet of the product owner

The owner's answers as the Factory (mode C) got them in run-13 (02.12.2026): the brand at the brand gate and the answers to the questions about the specification. The same sheet goes to every mode: A and A+D read it in the repository. It holds only what a product owner decides; technical rules are not here. Anything the sheet does not answer is not decided by the owner.

## Identity

| Question | Answer |
| --- | --- |
| Product name | YourChoice |
| UI language | Ukrainian (`uk-UA`) |
| Currency | Ukrainian hryvnia, `UAH`, shown as `₴` |

## Brand

| Question | Answer |
| --- | --- |
| Logo and favicon | The owner has none: the team creates a logo for the name (SVG) and a favicon from it |
| Photos | The owner's photos in `frontend/public/brand/` (hero, sign-in, profile and room backgrounds) and photos of the cards in `frontend/public/samples/cards/` |
| Colours | A black and white scheme (monochromatic); the exact shades are the team's choice, with readable contrast |
| Fonts | Not set by the owner |
| Corners | Square |
| Background blur | 1 px |
| Labels of form fields | Hidden: the placeholder inside the field names it; a filled number shows its unit in words («1 гість», «2 200 ₴ за ніч»), never a bare number; each field keeps its name for screen readers; every error says what is wrong and what to do |

## Product

| Question | Answer |
| --- | --- |
| Roles | Guest, customer, receptionist, admin |
| Receptionist and hotels | A receptionist works at one hotel |
| Stars filter in the hotel list | No |
| Payments, channel managers, loyalty | Not in the first release |
| Scope of the first release | Every feature of the brief stays: customers move and cancel their own bookings, reviews and the hotel's score, the front desk, staff accounts, reports with a CSV file, notifications in the app and by mail, popular hotels on the home page, the profile |
| May an admin work with bookings? | No: in the first release an admin has no bookings area; bookings are handled by the receptionists and the customers |
| Must a customer give a phone to make a booking? | Yes: a customer without a phone in their account is asked for it when they book |
| Which period do the nights and the revenue of a report belong to? | By the stay: the nights that fall inside the period and their share of the price (a booking made in November for a stay in December counts in December) |
| Is a customer notified when a receptionist books a room for them? | Yes: the customer gets a notification in the app and a letter about the new booking |
