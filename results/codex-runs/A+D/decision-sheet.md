# Decision sheet of the product owner

The owner's answers for run 13 (02.12.2026), including decisions made at the early Factory gates. A and A+D receive the same sheet. It holds only what a product owner decides; technical rules are not here. Anything the sheet does not answer is not decided by the owner.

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
| Colours | A black-and-white palette; the exact shades are the team's choice, with readable contrast |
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
| Admin booking workflow | Admins do not manage bookings in the first release |
| Customer phone | Ask a customer without a phone number to provide it when booking |
| Reports | Count only the nights that fall within the reporting period and their proportional share of the price |
| Receptionist-created bookings | Notify the customer in the app and by e-mail about a booking made for them by reception |
