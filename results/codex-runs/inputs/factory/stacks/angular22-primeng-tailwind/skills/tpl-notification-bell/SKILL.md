---
name: tpl-notification-bell
description: Scaffolds the notification bell of the header on the angular22-primeng-tailwind stack (reference-frontend header/notifications) - the unread count as a badge, a PrimeNG popover with the list newest first, unread marks, a one-word mark-all-read («Прочитано»), More and the empty state, presentational and fed by the shell. Use when a product notifies its signed-in users.
---

# Notification bell

Rules: FE-UI-01, FE-PRIME-03, FE-TEXT-01, FE-SPLIT-02. Domain: BKG-NTF-001 (skill `booking-notifications`). Factory default: DEF-UI-03 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-notification-bell --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-notification-bell"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/notification-bell/   NotificationBell: unreadCount, items, hasMore, texts; (opened) (selected) (readAll)
                          (moreRequested); the badge "9+" above 9; the list in a p-popover
  models/                 NotificationItem, NotificationBellTexts
  utils/                  formatBadgeCount
  config/                 NOTIFICATION_BELL_CONFIG
```

## Requires

The shell of `tpl-app-shell` (its header's `headerActions` slot); the colour tokens `primary`, `danger`, `background`, `text-secondary`; the icon `bell`.

## In the shell

```html
<acme-app-header [user]="user()" (signedOut)="signOut()">
  @if (receivesNotifications()) {
    <acme-notification-bell headerActions [unreadCount]="notifications.unreadCount()" [items]="notifications.items()"
      [hasMore]="notifications.hasMore()" [texts]="text.notifications" (opened)="notifications.loadFirstPage()"
      (selected)="openNotification($event)" (readAll)="notifications.markAllRead()" (moreRequested)="notifications.loadNextPage()" />
  }
</acme-app-header>
```

- Only a role the product notifies has the bell (DEF-UI-03, BKG-NTF-001: in the hotel product the customer and the receptionist): `receivesNotifications` is a `computed` of the signed-in user's role in one list of those roles kept beside `UserRole` (`core/auth`), and the notifications service reads nothing — no unread count, no list, no timer — for any other role (an admin).
- The bell sits beside the user menu, and on phones beside the menu button: the header's `headerActions` slot is shown at every width.
- The notifications service (`tpl-feature-service`, skill `booking-notifications`) reads the unread count on every navigation and every 60 seconds, the first page when the bell opens, the next on More; it maps each type to its words once (`NotificationType` → text constants), never a string compared in a template (the reference compared `type || payload.type` in the template).
- Choosing an item marks it read (`POST /notifications/{id}/read`) and opens its booking — its details on the page that lists it, never only that page's address (the same address navigates nowhere and shows nothing new); marking all read sets the count to 0.
- When the unread count grows, the service says so (`arrived`, a signal of the newest notification); a page that lists what notifications are about (the staff's bookings) reads its list again then, so a new booking shows without a reload.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
