---
name: screen-patterns
description: Shows the Designer, and the frontend checking its work, how each page pattern of the product looks - the shell, the full-screen auth-split, home-showcase, account-profile, resource-details, resource-catalog, staff-desk and the rest - as layouts at a desktop width with what lies where, so screen designs and mockups follow one look. Use for a screen design, a design review and the frontend's self-check against the design.
---

# How the page patterns look

Checked by: `design-review`.

The designer owns these layouts: a screen design starts from its pattern's layout and may change it only on purpose, saying why. Prices in a layout stand for the product's currency, formatted (DEF-PRC-01). The frontend's `fe-ui-patterns` says how a pattern is built; this skill says how it looks.

## Layouts of the shell

```
┌──────────────────────────────────────────────────────────┐
│ [logo → /]          Головна  …                [ Увійти ] │  guest
│ [logo → /]          Головна  …                     (👤)  │  signed in: hover → name (role), e-mail,
│                     ‾‾‾‾‾‾‾ active                       │  My profile, Sign out
├──────────────────────────────────────────────────────────┤
│ the page                                                 │
├──────────────────────────────────────────────────────────┤
│ [logo]                     © 2026 <productName>. Усі права захищено. │
└──────────────────────────────────────────────────────────┘
```

## Pattern `auth-split`

```
┌──────────────────────────────────────────────────────────┐
│ [logo → /]                                               │
│                                                          │
│  ЗНАК НАД ЗАГОЛОВКОМ                        ░░ photo ░░  │
│  Заголовок сторінки                        ░░ (focus) ░░ │
│                                                          │
│  Label¹                                                  │
│  [ field ......................... ]                     │
│  hint under the field                                    │
│  Label¹                                                  │
│  [ field ......................... ]                     │
│                                                          │
│  [ ███████ primary action ███████ ]                      │
│  Question? Link to the other page                        │
└──────────────────────────────────────────────────────────┘
```

¹ Only when `brand.fieldLabels` is `visible`; when `hidden`, no field shows its label and the placeholder inside names it (DEF-DS-04).

## Pattern `home-showcase`

```
┌──────────────────────────────────────────────────────────┐
│ ░░░░░░░░░░░░░░░░ banner photo (focus) ░░░░░░░░░░░░░░░░░ │
│  Заголовок, що з'являється                               │
│  по літерах                                              │
│  Опис в один-два рядки                                   │
│  [ ███ primary ███ ]  [ secondary ]                      │
├──────────────────────────────────────────────────────────┤
│  Популярні готелі                       Усі готелі →     │
│  ┌──────────── 5 ────────────┐┌──────────── 5 ─────────┐ │
│  │★★★★          photo       ││★★★           photo      │ │
│  │Назва · ⌖ Місто · статус (→)││Назва · ⌖ Місто · статус(→)│ │
│  └───────────────────────────┘└─────────────────────────┘ │
│  ┌────────── 4 ──────────┐┌─────────────── 6 ──────────┐ │
│  └───────────────────────┘└────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

## Pattern `account-profile`

```
┌──────────────────────────────────────────────────────────┐
│ ░░░░░░ profile-background photo under the overlay ░░░░░░ │
│ Мій профіль                                              │
│ Керуйте особистими даними та бронюваннями                │
│ ┌──────────┬───────────────────────────────────────────┐ │
│ │ [photo]  │ Катерина Коваль (Клієнт)                  │ │  card 70 % opaque,
│ │ [Змінити │ e-mail | ✓ Email підтверджено             │ │  photo and fields opaque
│ │   фото]  │ Особисті дані: Ім'я  Прізвище             │ │
│ │ JPG, PNG │                Ел. пошта  Телефон         │ │
│ │ до 5 МБ  │ Змінити пароль            [Зберегти зміни]│ │
│ └──────────┴───────────────────────────────────────────┘ │
│ Мої бронювання   (customers only)                        │
│ Майбутні | Минулі | Скасовані                            │
│ ┌────────┬───────────────────────────┬────────────────┐ │
│ │ photo  │ name, place, dates, guests│ state · price  │ │
│ │        │                           │ [Деталі]       │ │
│ └────────┴───────────────────────────┴────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

## Pattern `resource-details`

```
┌──────────────────────────────────────────────────────────┐
│ ░░░░░░ resource-background photo under the overlay ░░░░░░░ │
│ Готелі / Forest Lodge                                    │
│ Forest Lodge ★★★★                                        │
│ ⌖ Яремче, Україна                                        │
│ ┌──────────────── large ───────────┐┌──── small ───────┐ │
│ │                                  │└──────────────────┘ │
│ │                                  │┌──── small ───────┐ │
│ └──────────────────────────────────┘└──── [Усі фото·8]─┘ │
│ ┌──── Про готель ─────────────────────┐┌───────────────┐ │
│ │ description                         ││ 4,6 ★ Чудово  │ │  cards 70 % opaque,
│ │ [Wi-Fi] [Паркінг] [Сніданок] […]    ││               │ │  photos and fields opaque
│ └─────────────────────────────────────┘│ ⌖ На мапі     │ │
│ Доступні номери                        └───────────────┘ │
│ [Заїзд][Виїзд][Гості][Кімнат][Категорія] [Знайти номери] │
│ Знайдено 6 номерів                                       │
│ ┌────────┬───────────────────────────┬────────────────┐ │
│ │ photo  │ name  [category]          │ 3 200 <cur> / ніч  │ │
│ │        │ 1 кімната · 2 гості · 22м²│ 9 600 <cur> за 3 н.│ │
│ │        │ features                  │ [Забронювати]  │ │
│ └────────┴───────────────────────────┴────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

## Pattern `resource-catalog`

```
┌──────────────────────────────────────────────────────────┐
│ ░░░░░░ resource-background photo under the overlay ░░░░░░░ │
│ Знайдіть місце для відпочинку                            │
│ Усі готелі                                               │
│ [⌖ Місто або назва][📅 Заїзд][📅 Виїзд][👤 − 2 +] [Знайти]│
│ Знайдено 24 готелі                     [За популярністю ▾]│
│ [Ціна за ніч ▾] [Зручності ▾] [Скинути]                  │ «Скинути» only while a filter is chosen
│ ┌────────┬─────────────────┐ ┌────────┬─────────────────┐ │
│ │ photo  │ Forest Lodge ★★★★│ │ photo  │ City Garden ★★★★│ │ cards 70 % opaque
│ │        │ ⌖ Яремче · 4,6★   │ │        │ ⌖ Львів · 4,5★  │ │
│ │        │ 📶 Wi-Fi · 🅿 Паркінг│ │      │ 📶 Wi-Fi · ☕ Сніданок│ │ icon + word
│ │        │ від 3 200 <cur>/ніч [Переглянути]│ …               │ │
│ └────────┴─────────────────┘ └────────┴─────────────────┘ │
│                  [‹] [■1■] [2] [3] [›]                   │ current page filled, its number readable
└──────────────────────────────────────────────────────────┘
```

- [Знайти] shows a spinner and is disabled until the answer; the cards give way to skeleton cards meanwhile.
- Empty result: an illustration and what to change (dates, guests, filters) where the cards were.
- Stars only on the cards; the search and its filters have none. Only hotels that can be booked are listed: no card says there are no rooms.

## Pattern `staff-desk`

```
┌──────────────────────────────────────────────────────────┐
│ ░░░░░ profile-background photo under the overlay ░░░░░ │
│ Вітаємо, Олена Іваненко (Рецепціоніст)                   │
│ [📅 Заїзд][📅 Виїзд][Номер ▾][Стан ▾][🔍 Гість]  [Знайти] │
│ 6 бронювань на 12–15 грудня          [Створити бронювання]│
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐      │
│ │12–15 груд. [Не підтв.]│ … │ …   │ cards 70 % opaque     │
│ │⌂ Стандарт 101 │              │                       │
│ │👥 2 гості     │              │                       │
│ │👤 Відвідувач … │              │                       │
│ │   [⋯][Підтвердити]│ [Скасувати][Змінити]│             │
│ └──────────────┘ └──────────────┘ └──────────────┘      │
│                  [‹] [1] [2] [›]                         │
└──────────────────────────────────────────────────────────┘
```
