# Design system

The product's shared components, as templates in `frontend/public/mockups/components.html`. Each template is the product's markup (DEF-DS-07): the frontend builds one Angular component per tag (`ht-*`), with the same elements and classes; variants are inputs, slots are content. The prototype's entry is `frontend/public/mockups/index.html`.

Screens in the lists below are named as in `index.html`: `login`, `register`, `password-reset`, `invitation`, `home`, `shell`, `notifications`, `not-found`, `hotels`, `hotel`, `booking`, `profile`, `reception`, `reception-booking`, `admin-hotels`, `admin-rooms`, `admin-staff`, `admin-reports`.

## Rules every component keeps

- **Brand.** Corners come from `rounded-control`, `rounded-card`, `rounded-badge` (the brand's `corners` — never another radius). Headings use `font-heading`, the rest the body font. Colours are semantic tokens and the surface's `on-<surface>` only.
- **Field labels are hidden** (the brand's `fieldLabels`). A field's label is its accessible name and, in an empty field, the words that show inside it (a text that disappears once the field has a value, `peer-[:not(:placeholder-shown)]:hidden`); there is no visible label above a field. A number is never bare: the field's value carries its noun or unit («2 гості», «2 200 ₴ за ніч», «25 м²»).
- **One control.** Every field and every button is `h-control` high (an icon button `size-control`), one 1 px `border` (focus and an error change its colour, never its width), one inner padding. Rows of fields use `items-start`; the line under a frame (`min-h-5`) is kept for the hint or the error, so nothing moves.
- **States of a control** (DEF-DS-01), drawn by classes of the template and shown together by `ht-states`: _hover_ (`hover:`), _pressed_ (`active:`), _focus_ (`focus-visible:` outline in the focus colour, and for a field the border too), _disabled_ (`disabled` on a button, `aria-disabled="true"` on a field's root: not-allowed cursor, lower opacity), _busy_ (`aria-busy="true"` on a button, with `disabled`: a spinner replaces the icon), _error_ (`aria-invalid="true"` on a field's root: danger border and the error line instead of the hint, announced with `role="alert"`, linked to the field by `aria-describedby` in the Angular component).
- **Surfaces.** A component that lays its own background sets its colours with it (`bg-canvas on-canvas`; glass `glass-card on-glass`; over a photo `on-scrim`). Fields and chips are white on any surface, so they carry `bg-canvas on-canvas`. A component with no background of its own takes the surface it stands on.
- **Pointer.** Every clickable element has the pointer cursor (the theme sets it), a hover and a pressed look; targets are at least 44 px (`h-control`, `size-control`, `min-h-control`).
- **Variables** in a template's text are `<data value="…">sample</data>`; the frontend replaces each with the real value.
- **`data-pt`** names the PrimeNG part an element stands for; the frontend gives that part exactly those classes. What the library draws by itself and the design does not show is listed as _not shown_ and is taken off.
- **Overlays.** A dialog, a drawer, a popover, a menu and a panel of a field are drawn as they look open. The library places them over the page (`appendTo="body"`, its mask and positioning); the template draws the mask only where it has a look of its own (`data-pt="mask"`).

## Icons

`ht-icon name="…"` draws `frontend/public/brand/icons/<name>.svg` in the colour of the text beside it, 1 em by default, any other size by class (`size-5`). Every closed list the screens show as a symbol has its own icon:

| Amenity (`Amenity`) | Icon | Room feature (`domain.roomFeatures`) | Icon |
| --- | --- | --- | --- |
| `wifi` | `wifi` | `wifi` | `wifi` |
| `parking` | `car` | `breakfast` | `room-feature-breakfast` |
| `breakfast` | `room-feature-breakfast` | `balcony` | `room-feature-balcony` |
| `restaurant` | `amenity-restaurant` (own) | `air-conditioning` | `room-feature-air-conditioning` |
| `pool` | `amenity-pool` | `tv` | `desktop` |
| `spa` | `amenity-spa` (own) | `minibar` | `room-feature-minibar` |
| `gym` | `amenity-gym` (own) | `kettle` | `room-feature-kettle` |
| `pets` | `amenity-pets` (own) | `safe` | `lock` |
| `transfer` | `amenity-transfer` (own) | `bath` | `room-feature-bath` |
| | | `shower` | `room-feature-shower` |
| | | `sea-view` | `room-feature-sea-view` |
| | | `city-view` | `building` |
| | | `mountain-view` | `room-feature-mountain-view` |

The own icons (restaurant, spa, gym, pets, transfer) are drawn in the brand's manner: 24 px, a 1.75 stroke, round ends, `currentColor`. `ht-amenity-list` shows the amenities (variant `tiles`) and the room features (variant `features`) with these icons; each value its own, never one check mark for all.

## Atoms

### `ht-icon` · base `native`
An icon by name. Inputs: `name`, `label` (when the icon alone carries meaning; else it is decorative). Used everywhere.

### `ht-button` · base `p-button`
Variants: `primary` (filled, the one main action of a screen), `secondary` (outlined), `danger` (outlined in the danger colour), `text` (an action written as a link), `icon` (square `size-control`, needs `aria-label`). Slots: default (the label, one word: DEF-UI-14), `icon` (leading icon). Passes on: `href` (a link), `disabled`, `aria-busy`, `aria-label`, `class`. States: hover, pressed, focus, disabled, busy. _Not shown_: the library's own icon/label wrappers and badge. Used by every screen. A button that leads to another page is `ht-link-button`, never `ht-button href`.

### `ht-link-button` · base `native` (the frontend builds it as `<a pButton>`)
A link that looks like a button: an `<a>` with the same height, border, padding and states as `ht-button`, so it navigates. Variants: `primary`, `secondary`. Slots: default (the label, one word), `icon`. Passes on `href`, `class`. Used by `home` (the banner's two actions), `not-found` («Головна»), the header («Увійти») and the visitor's menu.

### `ht-badge` · base `native`
Variants: default (neutral, «Не підтверджено»), `success`, `warning`, `danger`, `info`, `count` (a small number, the bell's unread count). A state is never colour alone: it has a dot and a word. Slot: default. Used by `profile`, `reception`, `admin-staff`, the bell.

## Fields

Every field is one root with a label, a frame, and a hint/error line. Slots: `label`, `hint`, `error`. Root attributes: `aria-invalid`, `aria-disabled`.

### `ht-text-field` · base `native`
A single-line text or e-mail field: the shared field (label, frame, hint/error line) around a PrimeNG `pInputText` input (the element marked `data-pt="root"`). States: default, filled, focus, error, disabled. Hint for an e-mail: «наприклад, username@domain.com»; for a name an example name («наприклад, Олена»). Input `type` (`email` by default, `text` for a name, `tel`). The `label` element (the frame the input and the word inside it lie in) is `rounded-control bg-canvas on-canvas` in every variant (default, `filled`), so the word inside an empty field lies on canvas and reads on white on any surface, the scrim included (DEF-DS-05); the same holds for `ht-password-field`, `ht-text-area` and `ht-number-field`. Used by `login`, `register`, `password-reset`, `invitation`, `profile`, `reception`, `admin-*`, `hotels`.

### `ht-password-field` · base `native`
A masked field with a show/hide button («Показати пароль» / «Приховати пароль», `type="button"`, shown only once the field has a value: the root carries `data-filled` then, never before). The frame `span` around the input and the button is `relative flex rounded-control bg-canvas on-canvas`, like the text field's label. States as the text field. Used by `login`, `register`, `password-reset`, `invitation`, `profile`.

### `ht-text-area` · base `native` (the shared field around a PrimeNG `pTextarea`)
A multi-line field without resize, at most 500 characters, with a visible counter (`<data value="length">` / `maxLength`). Used by the review and the rejection reason (`profile`, `reception`), the hotel's description (`admin-hotels`).

### `ht-select-field` · base `native` (the shared field around a PrimeNG `p-select`)
A choice from a closed list. Variants: closed (default), `open` (the panel with options). Parts: `root`, `label` (the chosen value or the field's words), `dropdown`, `overlay`, `list`, `option` (chosen: `aria-selected="true"`). Used by `hotels`, `hotel`, `reception`, `admin-*`, the cascade form of a change.

Variant `search` (open, a long list): a search field on top (`pcFilter`) and options in groups (`optionGroup`: the cities, then the hotels), each with its icon. Used by `hotels` (the destination).

Variant `search-plain` (open, a long list without groups, none chosen): the same search field and plain options. Used by `admin-hotels` (the time zone).

Variant `search-empty` (the search found nothing, for both `search` and `search-plain`): the search field keeps what was typed, and in the place of the options one line, «Нічого не знайдено» (`emptyMessage`, the slot `empty`), in `text-secondary` at the options' height and padding, left-aligned like an option. It is not an option group's heading (no bold, no `optionGroup`) and cannot be chosen (`aria-disabled="true"`); the frontend gives PrimeNG's `emptyMessage` part these classes. Used wherever a field has a search.

### `ht-multiselect-field` · base `native` (the shared field around a PrimeNG `p-multiselect`)
Several values from a closed list (amenities, states). Variants: closed, `open` (options with a check mark and the value's icon). Parts as the select. Used by `hotels`, `admin-hotels`, `reception`.

### `ht-date-range-field` · base `native` (the shared field around a PrimeNG `p-datepicker` in range mode)
One range field for a stay with one month in its panel. Variants: closed (the summary in the field), `open` (the panel: month header, weekdays, days, the summary line «3 ночі · 10 гру – 13 гру» on its own line, then «Очистити» and «Застосувати»). Parts: `root`, `pcInputText`, `inputIconContainer`, `panel`, `header`, `pcPrevButton`, `title`, `pcNextButton`, `dayView`, `tableHeader`, `tableBody`, `day`, `buttonbar`. Day states: chosen end (`aria-selected`), in the range (`data-in-range`), never chosen (`aria-disabled`, struck through). The panel is as wide as its field. Used by `hotels`, `hotel`, `profile`, `reception`, `admin-reports`.

### `ht-checkbox` · base `native` (a label around a PrimeNG `p-checkbox`)
A box with a label (slot). Parts: `root`, `input`, `box`. States: unchecked, checked (`peer-checked`), focus, disabled. Used by `admin-staff` (selection).

### `ht-stepper-field` · base `native`
A number with minus and plus, whose middle always shows the value with its noun («2 гості», «1 номер»). Slot: default (the value text). Buttons are `size-control`; a button disables at the limit. Used by `hotels`, `hotel`, `reception`.

### `ht-number-field` · base `native` (the shared field around a PrimeNG `p-inputnumber`)
A number typed with its unit in the value («2 200 ₴ за ніч», «25 м²»). Parts: `root`, `pcInputText`. Used by `hotels` (price), `admin-hotels` (rooms: price, area, guests).

### `ht-code-field` · base `native` (the shared field around a PrimeNG `p-inputotp`)
The verification code: six boxes (`accounts.confirmationCodeDigits`), one digit each, every box `h-control` high. Parts: `root`, `pcInputText`. The hint names the e-mail the code went to (`<data value="email">`). Used inside `ht-code-step`, and by `profile` (e-mail change).

### `ht-password-requirements` · base `native`
The live list under a password being set: uppercase, lowercase, digit, special character, 8–16 characters. Each item is met (`data-met`, check mark) or not (cross). Used inside `ht-new-password`, and by `profile`.

### `ht-rating-field` · base `native`
Stars chosen as a radio group with «N/5». Slot: `hint` (the apology at 1–2 stars). Used by the review dialog (`profile`).

## Page frame

### `ht-page` · base `native`
Variants: default (the shell: header, `main` filling the height, footer), `bare` (no header or footer: the sign-in pages). Slot: default (the page). Used by every screen.

### `ht-header` · base `native`
The fixed header on its own surface: the logo (a link to the home page), the menu (the active item `aria-current="page"`; from the `nav` width (992 px) the items show, below it they hide behind the menu button), and the actions. Slots: `nav` (`ht-nav-link` items), `actions` (a visitor sees «Увійти», which hides below `nav` into the menu; a signed-in user sees `ht-notification-bell` — at every width — for a role the product notifies, and `ht-user-menu`, which hides below `nav`: its content moves into the menu). The menu of each role: everyone — «Головна», «Готелі»; a receptionist adds «Бронювання»; an admin adds «Готелі й номери», «Співробітники», «Звіти» and has no bookings and no bell. Used by every screen but sign-in and registration.

### `ht-nav-link` · base `native`
An item of the header's menu (an `<a>`, `h-control`, the current page `aria-current="page"` with a bottom edge in the primary colour). Slot: default. Passes on `href`, `aria-current`. Used by `ht-header`. The menus of `ht-mobile-menu` are plain `<a>` (the menu styles them itself).

### `ht-footer` · base `native`
The logo and «© <year> <productName>. Усі права захищено.» on the footer surface. Used by every screen but sign-in and registration.

### `ht-photo-backdrop` · base `native`
A brand photo under the overlay colour, blurred by the brand's blur and scaled a little past the edges; the content over it is `on-scrim` and never blurs. Slots: `photo` (an `<img>`; default `resource-background`), default (the content). Fills the height (`flex flex-1`). Used by `ht-auth-page` (`login`, `register`, `password-reset`, `invitation`), `home`, `hotels`, `hotel`, `profile`, `reception`.

### `ht-breadcrumbs` · base `p-breadcrumb`
«Готелі / <hotel>» («Готелі» leads to the hotels list). Parts: `root`, `list`, `item`, `itemLink`, `separator`. Slot: default (the list items). Used by `ht-hotel-header`.

### `ht-photo` · base `native`
The one shared photo place: `4:3`, the image cover-fitted; without a photo or when it fails to load it shows the brand's default picture (`/brand/placeholder.svg`), keeping its size and alt text. Slot: default (an `<img>` with `srcset`, `loading="lazy"`, size set; the main photo of a screen is `priority`). Used by every card and gallery.

## Menus

### `ht-user-menu` · base `native`
The user icon of the header: the trigger only (`aria-haspopup="menu"`; `aria-expanded` is passed on: `true` while its panel is open). Used by the header.

### `ht-user-menu-panel` · base `native` (a PrimeNG popover over the page)
The panel of the user icon: first and last name with the role in brackets, e-mail, «Мій профіль», «Вийти». The popover opens on hover with a mouse and on click or tap (a click while the hover has opened it keeps it open), closes when the pointer and focus leave, on a click outside and on Escape. Variants: default (the framed popover), `inline` (no frame: the same content inside the menu below `nav`). Slots: `name`, `role`, `email` (variables `fullName`, `role`, `email`). Used by the header's popover and `ht-mobile-menu`.

### `ht-mobile-menu` · base `p-drawer`
Variants: default (full screen, up to `ui.menu.fullScreenMaxPx`), `drawer` (a panel half the width sliding in from the right over a dimming mask, up to `ui.menu.drawerMaxPx`). Parts: `root`, `header`, `content`, `footer`. The mask is the library's own and has no part: the template draws the panel only. Slots: default (menu links, plain `<a>`), `actions` (a visitor's «Увійти» as `ht-link-button` `primary`; a signed-in user's `ht-user-menu-panel` `inline`). Closes on the close button, the mask and Escape; the focus stays inside and the page does not scroll under it. Used by the header.

### `ht-notification-bell` · base `native`
The bell of the header: the trigger with the unread count (`ht-badge count`; no badge when nothing is unread). Its name is read as one sentence, «Сповіщення, непрочитаних: 3». `aria-expanded` is passed on. Slot `count`: the badge and its hidden words (default), or only the hidden words when nothing is unread or the count is not known. Only for a role the product notifies (customer, receptionist). Used by the header.

### `ht-notification-panel` · base `native` (a PrimeNG popover over the page)
The bell's list: «Сповіщення», «Прочитати» (one word; its name is «Прочитати всі сповіщення»; disabled when nothing is unread), the list inside a scrolling area (at most `domain.pages.notifications` to a page, «Більше» under it while another page exists), and a state in the list's place. Slots: `actions`, `body` (a `ul` of `ht-notification-item`, or a state: loading rows, `role="alert"` error with «Повторити», «Сповіщень поки немає»), `footer`. 320 px wide, the full width of a phone's screen. Used by the header's popover.

### `ht-notification-item` · base `native`
One notification, the whole row a link to its booking (opening it marks it read): its type in words as the title («Бронювання підтверджено», «Просимо зателефонувати», «Бронювання відхилено» with its reason, «Бронювання змінено рецепцією», «Бронювання скасовано рецепцією», «Для вас створено бронювання»; for a receptionist «Нове бронювання», «Бронювання змінено клієнтом», «Бронювання скасовано клієнтом»), then the hotel, the dates (and the guest for a receptionist) and the time. Variants: default (read), `unread` (a dot, a bold title, hidden words «Непрочитане.»), `skeleton` (loading). Slots: `title`, default (details), `time` (variable `timeAgo`). Used by `ht-notification-panel`.

### `ht-menu` · base `p-menu`
A «⋯» menu of actions (a booking's «Попросити зателефонувати», «Відхилити з причиною»; the destroying one in the danger colour). Parts: `root`, `list`, `item`, `itemLink`, `itemLabel`. Slot: default (the items). Used by `reception`.

### `ht-popover` · base `p-popover`
A small panel over the page (the price filter, which stays open while its range is wrong). Parts: `root`, `content`. Slot: default. Used by `hotels`.

## Content

### `ht-card` · base `native`
Variants: default (canvas, 1 px border), `glass` (70 % canvas over a photo, `on-glass`). Slot: default. Used by `profile`, `hotel`, `admin-*`.

### `ht-score` · base `native`
The hotel's score — the mean of the stars with one decimal. Variants: default (the number, its word, the number of reviews; slots `value`, `word`, `count`), `compact` (a star and the number). Shown only when there is one: a card without a score passes no `ht-score`. Used by `hotels`, `hotel`, `profile`.

### `ht-amenity-list` · base `native`
Variants: default (two amenities as icon and word; its `li`s are the slot), `tiles` (all amenities as icon tiles), `features` (a room's features, icon and word; its `li`s are the slot). Each value has its own icon (→ Icons). Used by `hotels`, `hotel`, `booking`.

### `ht-hotel-card` · base `native`
Variants: default (the list's card: photo, name, stars, city and country, score when there is one, two amenities, «від X / ніч», «Переглянути» — a secondary link, since the page's one filled action is «Знайти»; slots `photo`, `title`, `stars`, `place`, `score`, `amenities`, `price`, `action`), `photo` (the home page's mosaic card: a full photo under a scrim that darkens toward the text — so the text reads on the default picture too —, the stars, the name, the city and the free rooms tonight in words, an arrow link to `/hotels/:id`; the number of bookings is never shown). The host stretches to its cell (`h-full`) and the `photo` card's root fills its full width (`w-full`), so in the mosaic's flex cells it never shrinks to the width of its text; its action at the bottom. Slots: `photo` (an `<img>`; the default picture when the hotel has none), `stars` (`ht-stars`), `title` (`hotelName`), `city` (`city`), `rooms` (`freeRooms`: «5 вільних номерів сьогодні», «1 вільний номер сьогодні», «3 вільні номери сьогодні», or «Сьогодні вільних номерів немає», by the plural of `identity.locale`). Used by `hotels`, `home`.

### `ht-stars` · base `native`
A hotel's stars as that many star icons with the number in words for assistive technology («4 зірки»). The variant is the number, `1`–`5`. Used by the `photo` hotel card.

### `ht-hotel-mosaic` · base `native`
The home page's grid of `photo` hotel cards: its children are `li`s; one column on phones, two from `sm`, a 12-column grid from `lg` (the cards 5 | 7, then 7 | 5 columns). Used by `home` (its loaded and loading states).

### `ht-popular-hotels` · base `native`
The home page's section: the heading «Популярні готелі», the link «Усі готелі» with an arrow to the hotels list, and the content under them (the mosaic, or a state in its place). Slot: default. Used by `home`.

### `ht-hero-banner` · base `native`
The banner of the home page (pattern `home-showcase`, DEF-UI-02): the `hero-background` photo under the overlay (`ht-photo-backdrop`), the content on its calm side. Slots: `title` (the page's `h1`; its letters rise one after another and stand still under reduced motion), `lead`, `actions` (two `ht-link-button`s, the first `primary`). Used by `home`.

### `ht-room-card` · base `native`
A room's offer: photo, name, category badge, «1 кімната · 2 гості · 22 м²», features, the price per night and for the stay, an action. Slots: `photo`, `title` (`roomName`), `category` (`category`), `facts` (`rooms`, `guests`, `area`), `features` (`ht-amenity-list` `features`), `night` (`pricePerNight`), `stay` (`priceForStay`), `nights` (`nights`: «3 ночі»), `action` (default: a `secondary` «Забронювати», since the page's one filled action is «Знайти»; for a receptionist and an admin «Докладніше»). Used by `hotel`, `booking`.

### `ht-room-list` · base `native`
The rooms found, one under another; children are `li`s holding `ht-room-card` or `ht-skeleton-card` `room`. Used by `hotel`.

### `ht-hotel-header` · base `native`
The head of a hotel's page: `ht-breadcrumbs` («Готелі» → `/hotels`, then the hotel), the name with its stars, the place with the map marker. Slots: `title` (the heading element: the page's `h1`; `hotelName`), `stars` (`ht-stars`), `place` (`city`, `country`). Used by `hotel`.

### `ht-hotel-info` · base `native`
«Про готель» (the description, the amenities as tiles) beside a card with the score and the hotel's map and «Мапа» (a `secondary` link that opens the hotel's Google Maps link in a new tab); both cards `glass`, one height. Slots: `description` (`description`), `amenities` (`ht-amenity-list` `tiles`), `score` (an `ht-score`; passed only when the hotel has one). The map is drawn as a place with the marker; the frontend embeds the hotel's Google map there. Used by `hotel`.

### `ht-rooms-section` · base `native`
«Доступні номери»: the heading, the search of rooms and what it found. Slots: `search` (an `ht-search-panel` `rooms`), default (the count and the cards, or a state). Used by `hotel`.

### `ht-room-details` · base `native`
The content of a room's dialog: `ht-room-photos` beside the category, the facts, the description (`roomDescription`), the features and `ht-stay-summary`. Used by `booking` (inside `ht-dialog` `wide`).

### `ht-room-photos` · base `native`
Every photo of a room: the chosen one large (`ht-photo`), all of them as thumbnails under it (a button each, the chosen `aria-current="true"`). Slot: `main`. Used by `ht-room-details`.

### `ht-stay-summary` · base `native`
The stay being booked as a list of terms: check-in (`checkIn`, with `checkInTime`), check-out (`checkOut`), guests, the price per night and the total for the nights (`priceForStay`). Used by `ht-room-details`, `booking` (the result).

### `ht-booking-card` · base `native`
Variants: default (the customer's booking: photo, hotel, city, dates and nights, guests, state, price, «Деталі»), `desk` (the front desk's: the state on its own line, the period and nights, the room, the guests, «Клієнт <name>» and the phone on its own line with its own icon, the actions full width on phones). Slots: `photo`, `actions`. Used by `profile`, `reception`.

### `ht-tabs` · base `native` (built on PrimeNG `p-tabs`)
Tabs (upcoming, past, cancelled; staff, archive); on phones a pill switch. Parts: `root`, `tablist`, `tab` (chosen: `aria-selected="true"`), `tabpanel`. Slots: `tabs`, default (the panel). Used by `profile`, `admin-staff`.

### `ht-pager` · base `native` (built on PrimeNG `p-paginator`)
Numbered pages: previous, pages (the current `aria-current="page"`, filled, its number readable), next. Parts: `root`, `prev`, `page`, `pages`, `next`. Used by `hotels`, `reception`, `admin-staff`, `admin-hotels`.

### `ht-data-table` · base `native` (built on PrimeNG `p-table`, with its selection bar and pager around it)
The staff table (changed by D-10: its selection bar is now the slot `bar`, and the column «Додано» is added): selection checkboxes, sortable headers (name, date added, last sign-in: `aria-sort`), rows (chosen: `aria-selected`) with the columns name, e-mail, role, hotel, date added, status badge and last sign-in, and its pager. Scrolls sideways inside its container on phones. Variants: default (nothing chosen), `selected` (rows chosen), `archive` (no checkboxes, no actions), `loading` (skeleton rows, `role="status"`, `aria-busy`). Slot: `bar` (an `ht-selection-bar`). Parts: `root`, `tableContainer`, `table`, `thead`, `headerRow`, `columnHeader`, `tbody`, `row`, `bodyCell`. Used by `admin-staff`.

## Search

### `ht-search-panel` · base `native`
The search in one row on the photo, a white card on phones. Variants: default (the destination chosen from a list — an `ht-select-field` with a search —, the stay's dates, guests, «Знайти»), `rooms` (dates, guests, rooms, category, «Знайти»; slots `dates`, `guests`, `rooms`, `category`, `action`). Slots of the default variant: `destination`, `dates`, `guests`, `action` (each holds the field as it is by default; a screen passes the same field in another state: an error at the dates, the open calendar, a busy «Знайти»). «Знайти» is busy until the answer. Used by `hotels`, `hotel`; the home page has no search form, its banner leads to the search (`ht-link-button`).

### `ht-filter-bar` · base `native`
The filters of a list. Slot: default (the price filter, the amenities, «Скинути» — shown only while a filter is chosen). In one row from `lg`; below it behind the «Фільтри» button (`aria-expanded`), which opens them under it. Variants: default (closed on phones), `open`. The sort is not here: it stands beside the count. Used by `hotels`.

### `ht-price-filter` · base `native` (a trigger and an `ht-popover` with two `ht-number-field`s)
The price per night: a trigger and its popover with «Від» and «До», «Очистити» and «Застосувати». Variants: default (closed), `open`. Root attribute `aria-invalid`: the range is wrong, the popover stays open with the reason (slot `error`, «Ціна «від» не може бути більшою за «до»»), the trigger's border is the danger colour. Slot `label` (the trigger's words, or the chosen range). Used by `hotels`.

### `ht-hotel-list` · base `native`
The list's grid: one column, two from `xl`; children are `li`s holding `ht-hotel-card` or `ht-skeleton-card`. Used by `hotels` (its loaded and loading states).

## States

### `ht-empty-state` · base `native`
An empty result: an icon, a heading, what to change, an optional action. Slots: `title`, default, `action`. Used by every list.

### `ht-error-state` · base `native`
A failed read: an icon, a heading, a hint and «Повторити». Slots: `title`, default, `action`. Used by every page that reads data.

### `ht-preloader` · base `native`
The page's loading state: the brand mark whose halves pulse one after another, centred where the content will be; shown only after `ui.loader.delayMs`, kept `ui.loader.minimumMs`, faded out as the content fades in; still under reduced motion; `role="status"` with a hidden label (slot: default). Used by every page that reads data.

### `ht-skeleton-card` · base `native`
A card-shaped placeholder for a list or grid while it loads; its blocks are `p-skeleton`. Variants: default (the list's card), `photo` (the home page's photo card), `room` (a room's card on the hotel page). Used by `hotels`, `home`, `hotel`, `reception`, `profile`.

## Dialogs and toasts

### `ht-dialog` · base `p-dialog`
A dialog on its mask (a dialog lies on canvas). Parts: `mask`, `root`, `header`, `title`, `pcCloseButton`, `content`, `footer`. Variants: default (32 rem), `wide` (48 rem, its content scrolls inside it: a room's photos beside its facts). Slots: `title`, default, `footer` (its buttons; on phones the first goes last). Closes on ×, Escape and a click outside. _Not shown_: the library's own maximise button. Used by `booking` (a room's details, the sign-in and phone questions, the result), `profile` (details, review), `reception`.

### `ht-confirm-dialog` · base `p-dialog`
Asks before an action (DEF-UI-14): two buttons, the action's own word (in the `danger` variant when it destroys) and «Скасувати», or «Назад» when the action is itself a cancellation. Variants: default, `danger`. Slots: `title`, default (the question), `confirm`, `cancel`. Used by `profile`, `reception`, `admin-staff`, `admin-hotels`.

### `ht-toast` · base `p-toast`
A message that goes away by itself. Variants: default (done), `error`. Parts: `message`, `messageText`, `summary`, `detail`, `closeButton`. Slots: `title`, default. Used by `profile` (the review's thanks), every form's failure.

## Photos

### `ht-photo-viewer` · base `native` (built on PrimeNG `p-galleria`)
The photo inside the screen on a dim mask; thumbnails lie over the photo's right edge on a translucent strip, the «Мініатюри» switch lies above the strip (`z-10`); previous/next, close, «N / M». While thumbnails are shown «Наступне фото» sits left of the strip (`right-28`), and at the screen's edge (`right-2`) once they are hidden. Every chip and button on the scrim (`scrim-chip`, the arrows, close, the counter, «Усі фото · N» of the gallery) carries `on-scrim`, so its text is the scrim surface's, wherever the component is used. Parts: `mask`, `root`, `content`, `thumbnails`. Slot: default (the photo). Used by `hotel`.

### `ht-photo-gallery` · base `native`
A hotel's photos: one large and two small (the third place has «Усі фото · N»). Variants: default (three or more), `two` (the second on the upper small place, no third), `one` (one place, the full width), `none` (no photo: the brand's default picture alone, one place, not a button). Every photo opens the viewer at itself. Used by `hotel`.

### `ht-photos-queue` · base `native`
The photos of a record waiting in its form (DEF-FORM-03): «Додати фото» (several at once), per photo its thumbnail, name and size, progress or its own error, up/down and remove; the first is the main one. Saved with the form's one «Зберегти». Used by `admin-hotels`.

## Account pages

The four account screens (`login`, `register`, `password-reset`, `invitation`) are pattern `auth-split` (DEF-UI-01): everything lies on the `scrim` surface over the `auth-background` photo; a white field or alert sets its own `bg-canvas on-canvas`.

### `ht-auth-page` · base `native`
The frame of the four account pages: `ht-page` `bare` (no header, no footer) with `ht-photo-backdrop` on the `auth-background` photo, the logo top left as a link to the home page, and the column on the calm side of the photo (the right on desktop, centred on phones). Slot: default (the page's `ht-auth-form` column). Used by `login`, `register`, `password-reset`, `invitation`.

### `ht-auth-form` · base `native`
The column of an account page, `max-w-md`: a small label (`eyebrow`) over the heading, the heading (`title`: the page's `h1`), a one-line `lead` (hidden when empty) and the content (the form, the links under it). Slots: `eyebrow`, `title` (the heading element with its classes), `lead`, default. In the prototype every state of a screen is one column under another; the product shows one at a time, and only the first heading of a prototype page is an `h1`.

### `ht-link` · base `native`
A text link (an `<a>`): `text-link`, underlined, 44 px tall. Slot: default. Passes on `href`. Used by the four account pages («Забули пароль?», «Зареєструватися», «Увійти», «Назад до входу»).

### `ht-alert` · base `native`
A message that stays in a form (a toast goes away by itself). Variants: default (`role="alert"`, an error: the danger edge and a warning icon; wrong credentials with the attempts left, the lock, a failed request) and `info` (`role="status"`: a new code sent, a password changed). A white card on the scrim (`bg-canvas on-canvas`); never colour alone: an icon and a bold title. Slots: `title`, default. Used by the four account pages.

### `ht-password-strength` · base `native`
The meter of a password being chosen on registration (DEF-FLD-05): 8 segments filled by the points 0–8 (`role="meter"`, `aria-valuenow`, `aria-valuetext`) and its word. Variants: `weak` (≤ 2 points), default (medium, 3–6), `strong` (≥ 7). Filled segments are `bg-text`, empty ones `bg-border`; the word carries the level. Shown once the password has a value. Used by `register` (through `ht-new-password`).

### `ht-code-resend` · base `native`
«Не отримали лист?» and the text button «Повторити», which asks for a new code (the earlier code stops working). Slot: default (the question). Used by `ht-code-step`.

### `ht-code-step` · base `native`
The step of the e-mail code: an optional `notice` (`ht-alert` `info`: a new code sent, naming the e-mail), `ht-code-field`, an optional `action` (the step's filled button) and `ht-code-resend`. Slots: `notice`, `hint` (replaces the code field's «надіслано на <e-mail>»), `error`, `action`. Root attribute: `aria-invalid` (the wrong or expired code: the error line instead of the hint). Used by `register` and `login` (an unconfirmed e-mail) as a step of their own, and inside the forms of `password-reset` (step 2) and `invitation`.

### `ht-name-fields` · base `native`
First name and last name side by side from `sm` (one column on phones), tops aligned (`items-start`), each with an example name as its hint (DEF-ACC-06). Variants: default, `first-invalid` (the first name's error: «Ім'я: 2–50 літер, можна апостроф і дефіс»). The invalid state is an input of the Angular component. Used by `register`, `invitation`.

### `ht-new-password` · base `native`
The password being set and its confirmation (DEF-ACC-04): the password field, an optional `strength` (`ht-password-strength`), the live `ht-password-requirements` and the confirmation field. Slots: `label` (the first field's words; «Пароль» by default, «Новий пароль» on the reset), `strength`. Variants: default, `weak` (the password's error), `mismatch` (the confirmation's error: «Паролі не збігаються — введіть той самий пароль»). Used by `register`, `password-reset`, `invitation`.

## Profile, my bookings, review and change (D-07)

Changes to earlier templates: `ht-booking-card` (default) has the slots `state` (an `ht-badge` of the state), `place`, `dates`, `nights`, `guests`, `price`, and its actions in a column up to `lg`, a row from it; `ht-text-area` has the slot `count` (the counter); `ht-link-button` has the variant `danger`; `ht-rating-field` has the variants `none` (no star chosen, no «N/5») and `low` (2 stars, the apology in `hint`); `ht-tabs` has the variants `past` and `cancelled` (the chosen tab). The profile photo is one photo shown by `ht-avatar`, not an `ht-photos-queue` (that one is for `admin-hotels`).

### `ht-page-head` · base `native`
The head of a personal page on the photo: the page's `h1` (slot `title`) and its lead (slot `lead`). Used by `profile`, `booking-change`.

### `ht-avatar` · base `native`
A person's photo or, without one, the initials of the first and last name (`initials`). Variants: default (initials), `photo` (slot: the `<img>`). Round, by the brand's badge corners. Used by `profile`.

### `ht-account-row` · base `native`
A fact of the profile with the action that changes it: a small label, the value, an optional `state` (a badge) and `action` (a secondary button named for assistive technology: «Змінити електронну пошту», «Змінити пароль»). Used by `profile`.

### `ht-profile-card` · base `native`
The card of pattern `account-profile`, 70 % opaque: on the left the photo (`photo`: `ht-avatar`), «Змінити» (`photo-action`), the formats hint with `photoLimit` and the reason of a refused photo (`photo-error`); on the right the name with the role in brackets (`name` = `fullName`, `role`) and the content: the e-mail row, the personal data form, the password row, «Зберегти». Used by `profile`.

### `ht-review-left` · base `native`
«Відгук залишено» with a check mark, in place of the «Відгук» action once a review is sent. Used by `my-bookings`.

### `ht-booking-details` · base `native`
The content of the booking's details dialog (`ht-dialog` `wide`): the hotel's photo, name, place, the room, the state (`state`), the rejection's reason and its time (slot `reason`: an `ht-alert`), `ht-stay-summary`, when it was made (`createdAt`), the hotel's time zone (`timeZone`) and the link to the hotel's page. Used by `my-bookings`.

### `ht-review-form` · base `native`
The content of the review dialog: the hotel (photo, name, place, score), a `notice` for a failure, `ht-rating-field` (`rating`) and `ht-text-area` (`comment`, its counter to the comment limit). Used by `my-bookings` inside `ht-dialog`.

### `ht-step` · base `native`
A step of the change form: city → guests and dates → hotel → room. Variants: default (open: its number, title and fields), `done` (filled: a check mark, the value and «Змінити»), `closed` (`aria-disabled`: waits for the step before it, with the words that say what opens it). Slots: `number`, `title`, default, `action`. Used by `booking-change`, and by the front desk's change with the hotel step fixed.

### `ht-cascade-form` · base `native`
The change form's frame, 70 % opaque: the steps one under another and beside them (under them on phones) «Нова вартість» (`ht-stay-summary`), the notice that the hotel answers again, «Назад» and the main action «Змінити» (slot `actions`). Used by `booking-change`.

## Front desk (D-08)

Changes to earlier templates: `ht-booking-card` `desk` has the slots `state` (an `ht-badge`), `dates`, `nights`, `room`, `guests`, `hotel` (an `li`, only for a receptionist of several hotels), `guest` (an `li`: «Клієнт <name>» or «Відвідувач <name>»), `phone` (an `li`, left out when there is no phone) and `actions` (an empty `actions` slot is a card with no action); its actions wrap from `sm`. `ht-cascade-form` has the slot `back` (the «Назад» link; the front desk's leads to `/reception`). The menu «Ще» of a card is an `ht-button` `secondary` (the `ellipsis-h` icon and the word «Ще», named «Інші дії», `aria-haspopup="menu"`, `aria-expanded`) that opens an `ht-menu`.

### `ht-booking-grid` · base `native`
The front desk's grid of cards: one column, two from `md`, three from `xl`; children are `li`s holding `ht-booking-card` `desk` or `ht-skeleton-card` `desk`. Used by `reception`, `reception-booking`.

### `ht-skeleton-card` variant `desk`
The placeholder of a desk card while the bookings load. Used by `reception`.

### `ht-desk-filter` · base `native`
The filter of the front desk: the period (`dates`, an `ht-date-range-field`), the hotel (`hotel`, an `li`-less wrapper `div` with an `ht-select-field`, passed only for a receptionist of several hotels), the room (`room`), the states (`states`, an `ht-multiselect-field`), a guest's name or phone (`guest`, an `ht-text-field`) and «Знайти» (`action`, `secondary`: the page's filled action is «Створити»). One row from `lg`, a white card on phones. Used by `reception`.

### `ht-segmented-field` · base `native`
Two choices of one value as a pair of buttons (`aria-pressed`: the chosen one filled). Slots `first`, `second` («Відвідувач», «Клієнт»). Variant `second`: the second is chosen. Used by `reception-booking` (who the booking is for).

### `ht-new-booking-form` · base `native`
The content of the dialog «Нове бронювання»: slots `kind` (`ht-segmented-field`), `hotel` (an `ht-select-field`, only for one who serves several hotels), `guest` (a visitor's `ht-name-fields` and phone, or a customer's e-mail), `stay` (dates and guests, in one row from `sm`), `room` (the free rooms, an `ht-select-field` whose value names the room and its price per night), `notice` (an `ht-alert`: no free room, a room taken) and `summary` (`ht-stay-summary`). Used by `reception-booking`, inside `ht-dialog`.

## The admin's hotels and rooms (D-09)

Screens: `admin-hotels`, `admin-hotel-form`, `admin-rooms`, `admin-room-form`. Existing components these use: `ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-link-button`, `ht-button`, `ht-toast`, `ht-confirm-dialog`, `ht-empty-state`, `ht-error-state`, `ht-preloader`, `ht-pager`, `ht-photo`, `ht-photos-queue` (the room's form uses it too).

**Filled variants.** A prototype field cannot hold a typed value, so a `filled` variant shows the value in its slot `value` over the frame (the label stays its accessible name, `sr-only`); the Angular component puts the real value in the input. Added: `ht-text-field` `filled`, `ht-text-area` `filled` (the `count` slot reads «27 / 300»: the room's description limit is `domain.resources.unitDescriptionMaxLength`, the hotel's `fields.longTextMaxLength`), `ht-number-field` `empty` (no value, its label inside) and `filled` (the value with its unit: «1 кімната», «2 гості», «25 м²», «2 200 ₴ за ніч» — never a bare number), `ht-select-field` `filled` (the chosen value in the text colour), `ht-multiselect-field` `filled` (the chosen values joined), `ht-select-field` `search-plain` (a long closed list without groups, open, with its search and none chosen: the time zone; the frontend's list is `Intl.supportedValuesOf('timeZone')`), `ht-photos-queue` `empty` (only «Додати фото»).

### `ht-admin-list` · base `native`
The admin's list: a `ul` whose children are `li`s holding an `ht-admin-row` or an `ht-skeleton-card` `row`. Used by `admin-hotels`, `admin-rooms`.

### `ht-admin-row` · base `native`
A row of the admin's list (a hotel, a room) on glass (`on-glass`): the photo (`photo`, an `ht-photo`), the name (`title`, an `h2`), the place or category (`place`), the facts (`facts`, `li`s: stars and rooms count; guests, area and price per night) and the actions (`actions`: `ht-link-button` secondary «Номери», «Змінити» and danger «Видалити»; no archive). The photo on top and the actions one under another, full width, up to `sm`; a row from `sm`. Used by `admin-hotels`, `admin-rooms`.

### `ht-skeleton-card` variant `row`
The placeholder of an admin's row while the list loads. Used by `admin-hotels`, `admin-rooms`.

### `ht-form-section` · base `native`
A section of an admin's form on glass: an `h2` (`title`) and a grid of fields, one column on phones, two from `sm` (a wide field sits in a `sm:col-span-2` wrapper), tops aligned. Used by `admin-hotel-form`, `admin-room-form`.

### `ht-form-actions` · base `native`
The end of a form, on glass, under every section: «Назад» (a secondary link; with unsaved changes it asks first through `ht-confirm-dialog`) and the page's one filled action «Зберегти», disabled while a field is invalid and busy (`aria-busy`) while it sends. «Зберегти» is the one save of the fields and the photos together (DEF-FORM-03). Used by `admin-hotel-form`, `admin-room-form`.

## The admin's staff and reports (D-10)

Screens: `admin-staff`, `admin-reports`. Existing components these use: `ht-page`, `ht-photo-backdrop`, `ht-page-head`, `ht-link-button`, `ht-button`, `ht-tabs`, `ht-text-field`, `ht-select-field`, `ht-date-range-field`, `ht-badge`, `ht-pager`, `ht-empty-state`, `ht-error-state`, `ht-preloader`, `ht-dialog`, `ht-confirm-dialog`, `ht-toast`.

Changes to earlier templates: `ht-data-table` (above), `ht-checkbox` `checked` (the input is `checked`: a chosen row), `ht-tabs` `staff` and `archive` (the staff page's two tabs, «Співробітники» and «Архів», one chosen; a screen with other tabs adds its own variant), `ht-date-range-field` `empty` (placeholder «Період звіту», no value; the error slot reads «Оберіть період звіту»), and the new icon `download`.

### `ht-list-filter` · base `native`
The search of the staff list on glass: slots `search` (an `ht-text-field`, «Пошук за ім'ям або e-mail») and `status` (an `ht-select-field`, «Усі статуси»). One row from `lg` with tops aligned, one column below it. Variants: default, `search` (the archive: no status filter). Used by `admin-staff`.

### `ht-selection-bar` · base `native`
The row over the staff table while rows are chosen: «Вибрано N з M» (`selectedCount`, `totalCount`; `role="status"`) and the actions (default slot: «Скасувати вибір» `text`, «Заблокувати» and «Розблокувати» `secondary`, «Архівувати» `danger`), wrapping on phones. Used by `admin-staff`, in the `bar` slot of `ht-data-table`.

### `ht-report-form` · base `native`
The report's form on glass: slots `type`, `hotel`, `period` and `action` (each holds its field by default: two filled `ht-select-field`s, an `ht-date-range-field` and the primary «Побудувати»; a screen passes the same field in another state: an error, empty, a busy or disabled button). One row from `lg`, tops aligned with the frames; a column on phones. Used by `admin-reports`.

### `ht-report-card` · base `native`
A report on glass: `title` (an `h2`), `period` (the hotel scope and the period, variables `hotelScope`, `reportPeriod`), `action` (the `secondary` «Завантажити» with the `download` icon, named «Завантажити звіт як CSV») and the report (default slot, an `ht-report-table`). Variants: default, `empty` («Немає даних» instead of the table; the default slot is its words; the action is passed `disabled`). Used by `admin-reports`.

### `ht-report-table` · base `native`
The report's table on canvas: a `caption` for assistive technology, the first column a row header, numbers right-aligned, scrolling sideways inside its container on phones. Variants: default (the staff report: Рецепціоніст, Підтверджено, Відхилено, Попросили зателефонувати, Створено), `hotels` (Готель, Бронювання, Ночі, Виторг, Середня оцінка; «—» when there is no rating). Parts: `root`, `table`, `thead`, `headerRow`, `columnHeader`, `tbody`, `row`, `bodyCell`. Used by `admin-reports`.

## Showcase only

### `ht-states` · base `native`
Marked `data-showcase`: the prototype's page of every control's states (hover, pressed, focus, disabled, busy, error) and the header of a signed-in user. The frontend does not build it.

## Open points

- A template is library-based (`p-button`, `p-breadcrumb`, `p-drawer`, `p-menu`, `p-popover`, `p-dialog`, `p-toast`) only when every element with classes is a part of that one component. A shared field, tabs, a pager, a table and the viewer wrap library controls in markup the library does not draw (a hint line, a selection bar, a switch), so they are `native`; the frontend builds each on its PrimeNG control (named beside the component). Their `data-pt` marks say which part of that control an element stands for.
- Every `data-pt` of a library-based template (`p-button`, `p-breadcrumb`, `p-drawer`, `p-menu`, `p-popover`, `p-dialog`, `p-toast`) was checked against the installed library's own list (`run.mjs --pt <base>`).
- Links in the templates are `#` until the screen's mockup exists; each screen design points them at its mockup. The logos of `ht-header`, `ht-footer` and `ht-auth-page`, the header's «Увійти», the menu's «Готелі» and «Усі готелі» now lead to the home, sign-in and hotels' mockups; the menu's other items stay `#` until their screens' mockups exist.
- The header's popovers (`ht-user-menu-panel`, `ht-notification-panel`) are separate templates from their triggers: a screen draws the panel where the library's popover would lay it (under the header, right-aligned to its trigger; the notification list the full width of a phone's screen).
- The «Прочитати» button of the bell's list is one word (DEF-UI-14) and is named «Прочитати всі сповіщення» for assistive technology.
- In the prototype a field cannot show a typed value (its input is inside the template), so a state that keeps the entered values («запит не виконано», «заблоковано») shows the fields as drawn and says in its text that the values are kept; the frontend keeps them.
