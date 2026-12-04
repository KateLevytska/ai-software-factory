# Header, menu and footer (the shell)

Mockup: `frontend/public/mockups/shell.html` · DEF-UI-03 · UC-1, UC-13, UC-14, F-15.

## 1. Purpose

Every screen except sign-in and registration sits in this frame: the header with the menu of the viewer's role, the bell for a role that is notified, the user icon, and the footer. The header's main action for a visitor is «Увійти» (outlined: the page's own primary action stays the only filled button).

## 2. Layout

- **From 992 px (`nav`).** One row, 64 px high, `max-w-7xl`, 16 px side padding: the logo (a link to the home page), the menu items one after another (the current one has a bottom edge, `aria-current="page"`), and at the right the actions — a visitor «Увійти»; a customer or a receptionist the bell then the user icon; an admin the user icon only.
- **769 to 991 px.** The menu items hide: the logo, and at the right «Увійти» is gone too (it is in the menu), the bell (a notified role) and the menu button. The menu button opens the **drawer**: a panel half the width (`ui.menu.drawerWidthPercent`) sliding in from the right edge over a dimming mask that fades in; the close button, the mask and Escape close it; the focus stays inside and the page does not scroll under it.
- **Up to 768 px (`ui.menu.fullScreenMaxPx`).** The same header; the menu button opens a **full-screen menu**: the logo and a close button at the top, the menu items in a column, and below them the visitor's «Увійти» (full width) or the signed-in user's name with the role, e-mail, «Мій профіль», «Вийти».
- **The bell's list** opens under the header, right-aligned to the bell, 320 px wide; on a phone it takes the width between the screen's 16 px margins. The **user menu** (from 992 px) opens under the user icon, 288 px wide.
- **Footer.** The logo (a link to the home page) and «© <year> <name>. Усі права захищено.»: in a row from `sm`, in a column on phones.
- The prototype draws the header of each role one under the other, the open user menu and the open bell list, the two menus in frames of their widths, and the footer; the product shows one at a time, over the page.

## 3. Surfaces

The header lies on the `header` surface (`surface-header on-header`), the footer on `footer` (`surface-footer on-footer`), as the brand names them. The two panels, the drawer, the full-screen menu and the fields of the bell lie on `canvas` (`bg-canvas on-canvas`); the drawer's mask is the `scrim` colour at 70 %. No colour of its own.

## 4. Main action

For a visitor: «Увійти», `ht-link-button` `secondary` (the page under the header keeps the only `primary`); in the menu below 992 px it is `primary` and full width, the one action of the menu. For a signed-in user the header has no main action; «Вийти» is a menu item.

## 5. What is shown

The menu of each role, in this order (a role's pages only for that role):

| Role | Items |
| --- | --- |
| Visitor | Головна, Готелі |
| Customer | Головна, Готелі (the customer's bookings are on the profile page, reached by the user menu) |
| Receptionist | Головна, Готелі, Бронювання |
| Admin | Головна, Готелі, Готелі й номери, Співробітники, Звіти — no bookings, no bell |

The user menu: first and last name with the role in brackets, the e-mail, «Мій профіль», «Вийти». The bell: its unread count in a badge (none when everything is read); a role that is never notified (the admin) has no bell and the client asks nothing about notifications.

Variables (DEF-DS-06):

| Text | Variable |
| --- | --- |
| «Олена Іваненко» in the user menu and the menu | `fullName` |
| «Клієнт», «Рецепціоніст», «Адміністратор» | `role` |
| the e-mail in the user menu and the menu | `email` |
| the count on the bell, «3» | `unreadCount` |
| a notification's hotel, dates and time in the open list | `hotelName`, `stayRange`, `timeAgo` |
| the logo's alt text, the footer's name | `productName` |
| the footer's year | `year` |

## 6. States

| Id | State | How it looks |
| --- | --- | --- |
| `#visitor` | Visitor | Menu «Головна», «Готелі»; «Увійти»; no bell, no user icon |
| `#customer` | Customer | Menu of everyone; the bell with a count; the user icon |
| `#receptionist` | Receptionist | Menu with «Бронювання» current; the bell (a count of 12); the user icon |
| `#admin` | Admin | «Готелі й номери» current, «Співробітники», «Звіти»; the user icon only |
| `#user-menu` | The user menu open | The panel under the icon; the icon `aria-expanded="true"` |
| `#bell-open` | The bell's list open | The list under the bell, two notifications (the full states are on `notifications`) |
| `#menu-full-screen`, `#menu-full-screen-customer` | Full-screen menu (≤ 768 px) | A visitor's with «Увійти»; a customer's with their name, e-mail, «Мій профіль», «Вийти» |
| `#menu-drawer` | Drawer (769–991 px) | An admin's menu in a half-width panel over the dimmed page |
| `#footer` | Footer | The logo and the rights line |

The user menu opens on hover with a mouse and on a click or a tap (a click while the hover has opened it keeps it open), and closes when the pointer and the focus leave it, on a click outside and on Escape.

## 7. Components

`ht-header`, `ht-nav-link`, `ht-notification-bell`, `ht-notification-panel`, `ht-notification-item`, `ht-user-menu`, `ht-user-menu-panel`, `ht-mobile-menu` (default and `drawer`), `ht-link-button`, `ht-badge` (`count`), `ht-footer`. New in this task: `ht-nav-link`, `ht-link-button`, `ht-user-menu-panel` (the panel split from `ht-user-menu`), `ht-notification-panel` and `ht-notification-item` (split from `ht-notification-bell`).

## 8. Links

| Link | Mockup | App route |
| --- | --- | --- |
| the logo, «Головна» | `/mockups/home.html` | `/` |
| «Готелі» | `#` | `/hotels` |
| «Бронювання» | `#` | `/reception` |
| «Готелі й номери» | `#` | `/admin/hotels` |
| «Співробітники» | `#` | `/admin/staff` |
| «Звіти» | `#` | `/admin/reports` |
| «Увійти» | `/mockups/login.html` | `/login` |
| «Мій профіль» | `#` | `/profile` |
| a notification | `#` | the booking: `/profile` (customer), `/reception` (receptionist) |

## 9. Text

Menu «Головна», «Готелі», «Бронювання», «Готелі й номери», «Співробітники», «Звіти»; «Увійти»; the user icon «Профіль»; «Мій профіль», «Вийти»; the bell's name «Сповіщення, непрочитаних: 3»; the menu button «Меню», its close button «Закрити»; the roles «Клієнт», «Рецепціоніст», «Адміністратор»; the footer «© 2026 <name>. Усі права захищено.».
