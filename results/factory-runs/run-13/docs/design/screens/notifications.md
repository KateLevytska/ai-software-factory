# Notifications: the bell and its list

Mockup: `frontend/public/mockups/notifications.html` · DEF-UI-03 · UC-13, UC-14, F-28.

## 1. Purpose

A customer and a receptionist learn from the bell what happened to a booking: the bell shows how many notifications are unread, its list shows them newest first, and a notification opens its booking. The one action of the list is «Прочитати» (all of them); the bell is in the header (see `shell`).

## 2. Layout

- **375 px.** The list opens under the header over the page, between the 16 px margins of the screen (the full width), at most 20 rem (320 px) high in its scrolling area; the title «Сповіщення» on the left of its first line, «Прочитати» on the right; the rows under it; «Більше» centred under the last row while another page exists.
- **1280 px.** The same list, 320 px wide, right-aligned to the bell.
- A row: a 8 px dot (unread only) in a fixed column, then three lines — the type in words (bold when unread), the details (the hotel and the dates, with the guest's name for a receptionist and the reason for a rejection), the time. The whole row is the link, at least 44 px high.
- The prototype shows each state as a bell with its list under it, in a grid of one, two or three columns; the product shows the list in a popover over the page.

## 3. Surfaces

The list lies on `canvas` (`bg-canvas on-canvas`, a 1 px border and a shadow, as a popover); the bell lies on the `header` surface. Unread is shown by the dot and the bold title and said in words for assistive technology («Непрочитане.»), never by colour alone. No colour of its own.

## 4. Main action

«Прочитати» (`ht-button` `text`, one word; its name for assistive technology «Прочитати всі сповіщення»): marks every notification read and sets the count to 0. It is disabled when nothing is unread, and while the list is loading or failed. Opening a row is the other action: it marks that notification read and opens its booking.

## 5. What is shown

In the order of `emphasis`: the unread count on the bell; the title «Сповіщення»; the rows, newest first, `domain.pages.notifications` to a page; «Більше». Left out on purpose: the notification's e-mail (it goes by mail), a delete or an archive of a notification (nothing changes it but reading).

The type of a notification in words:

| Recipient | Event | Title |
| --- | --- | --- |
| Customer | confirmed | «Бронювання підтверджено» |
| Customer | asked to call | «Просимо зателефонувати» |
| Customer | rejected | «Бронювання відхилено» and «Причина: …» |
| Customer | changed by the front desk | «Бронювання змінено рецепцією» |
| Customer | cancelled by the front desk | «Бронювання скасовано рецепцією» |
| Customer | created by the front desk | «Для вас створено бронювання» |
| Receptionist | new booking | «Нове бронювання» |
| Receptionist | changed by the customer | «Бронювання змінено клієнтом» |
| Receptionist | cancelled by the customer | «Бронювання скасовано клієнтом» |

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| the count on the bell, «3» | `unreadCount` |
| the hotel's name in a row | `hotelName` |
| the stay, «10 гру – 13 гру» | `stayRange` |
| the guest's name in a receptionist's row | `guestName` |
| the rejection's reason | `reason` |
| the time, «5 хв тому», «вчора» | `timeAgo` |

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#loaded-customer` | Loaded, a customer | Six rows, one of each type, three unread; «Прочитати» on; «Більше» under the rows |
| `#loaded-receptionist` | Loaded, a receptionist | Three rows, one of each type, two unread; the bell's count is 2 |
| `#all-read` | All read | The rows without dots or bold; the bell without a badge (its name says «Сповіщення, непрочитаних немає»); «Прочитати» disabled |
| `#empty` | Empty | A bell icon, «Сповіщень поки немає» and a line of what will appear here; «Прочитати» disabled |
| `#loading` | Loading | Three skeleton rows, `role="status"` («Завантажуємо сповіщення»); «Прочитати» disabled; the bell shows no count (its name is just «Сповіщення») |
| `#error` | Failed request | `role="alert"`: a warning icon, «Не вдалося завантажити сповіщення», «Перевірте з'єднання й повторіть спробу.» and «Повторити» (`secondary`); «Прочитати» disabled |

The bell reads the unread count every 15 seconds and pauses in a hidden tab (the owner's decision A-01); a new notification about a booking refreshes `/reception` without a reload. An admin has no bell and the client asks nothing about notifications.

## 7. Components

`ht-notification-bell`, `ht-notification-panel`, `ht-notification-item` (default, `unread`, `skeleton`), `ht-badge` (`count`), `ht-button`, `ht-icon`. New in this task: `ht-notification-panel`, `ht-notification-item` (the bell's panel and rows split from `ht-notification-bell`).

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| a row | `#` (the profile's and the front desk's mockups do not exist yet) | the booking: `/profile` (customer), `/reception` (receptionist) |
| «Більше» | none: an action of the list, it reads the next page | the same list |
| «Повторити» | none: an action of the list, it sends the request again | the same list |

## 9. Text

«Сповіщення», «Прочитати», «Більше», «Повторити»; the titles of the table above; «Причина: на ці дати немає вільних номерів»; «Сповіщень поки немає» — «Тут з'являться новини про ваші бронювання.»; «Не вдалося завантажити сповіщення» — «Перевірте з'єднання й повторіть спробу.»; times «5 хв тому», «1 год тому», «вчора», «2 дні тому».
