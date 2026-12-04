---
name: tpl-app-shell
description: Scaffolds the shell layout of the product's screens on the angular22-primeng-tailwind stack - a fixed header (logo, menu with the active item, sign-in for a guest or the signed-in user's menu, a full-screen mobile menu on phones and a side panel sliding in from the right on medium screens), a footer (logo, copyright) and the brand config with the product's name and logo. Use for the layout shell task and whenever a screen needs the header and footer.
---

# App shell: header and footer

Rules: FE-UI-01, FE-UI-03, FE-UI-04, FE-ROUTE-02, FE-TEXT-01, FE-PERF-05.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-app-shell --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-app-shell"`; `kept` lists a shared file another template already wrote (`core/config/brand.config.ts`); `next` lists the follow-up edits. It never overwrites a file: when `core/layout/app-header/` exists, use it.

## Options

None: one shell per product.

## Creates

```
core/config/brand.config.ts        BRAND_CONFIG: productName (identity.name), logo, authPhotoSrc
core/layout/
  shell-layout/                    ShellLayout: header, <main> under it, footer; the user (guest for now)
  app-header/                      AppHeader: logo, menu (active item: accent colour and underline),
                                   sign-in or UserMenu, the menu button below the theme's nav breakpoint
                                   (ui.menu.drawerMaxPx); translucent once scrolled;
                                   a headerActions slot at every width (the notification bell)
  user-menu/                       UserMenu: user icon; on hover, a click or a tap a panel with name
                                   (role), e-mail, My profile and Sign out; closes on a click outside,
                                   when the focus leaves and on Escape
  mobile-menu/                     MobileMenu: PrimeNG Drawer (focus kept, Escape, no page scroll):
                                   logo, the user, the menu, sign-in or profile and sign-out; up to
                                   ui.menu.fullScreenMaxPx full screen, up to ui.menu.drawerMaxPx a panel
                                   ui.menu.drawerWidthPercent wide, position="right", sliding in (translateX
                                   100 % → 0, ui.menu.drawerSeconds ease-in-out) over a fading overlay
                                   (ui.menu.overlaySeconds) that closes it — all of PRODUCT_CONFIG
                                   (DEF-UI-03; reference-frontend header)
  app-footer/                      AppFooter: logo and "© <year> <productName>. All rights reserved." on
                                   the brand's footer surface (PRODUCT_CONFIG.brand.surfaces.footer, on-footer)
  brand-logo/                      BrandLogo: the logo linking home, named by the product
  models/                          NavItem, HeaderUser, HeaderSurface
  layout.config.ts                 LAYOUT_CONFIG (scroll threshold), LAYOUT_LINKS (home, sign-in, profile)
  layout.constants.ts              LAYOUT_TEXT, NAV_ITEMS (an item's roles: who sees it)
  list-visible-nav-items.util.ts   listVisibleNavItems: the items of everyone and of the user's role
```

## Requires

`core/routing/app-route.enum.ts` with `Home`, `Login` and `Profile` (add what is missing), and the icons `bars`, `user` and `sign-out` in the brand's icon set.

## The product's name

`BRAND_CONFIG.productName` is how the app reads the product's name: the header's and the footer's logo, the copyright and the sign-in pages (`tpl-auth-layout`). The page's `<title>` and its icon are not code: the Factory generates them into the head of `src/index.html` from `identity.name` and `brand.favicon`, and no service sets the title again. It reads `PRODUCT_CONFIG.identity.name`, generated from `product.variables.yaml` — the name's one home, renamed only on the brand card. Never type the name anywhere, not even in `brand.config.ts`.

## Users

- A guest sees sign-in (`LAYOUT_LINKS.signIn`); a signed-in user (`HeaderUser`: first and last name, e-mail, the role as the API names it and in words) sees the user menu, and `signedOut` asks the session to sign out.
- Until the product has a session, `ShellLayout` passes a guest; the task that adds sign-in binds the session's user to `user` and its sign-out to `signOut()`.
- A page of one role names its roles in its `NAV_ITEMS` entry (`roles: [UserRole.Receptionist]`, the enum of `tpl-role-guard`: the first such page types `NavItem.roles` and `HeaderUser.role` as `UserRole`); the header shows it only to signed-in users with that role (`listVisibleNavItems`), on desktop and in the mobile menu. Items without roles are for everyone. The route itself is still guarded (`tpl-role-guard`): hiding is not protection.

## After scaffolding

1. Leave `productName` (it reads `PRODUCT_CONFIG.identity.name`) and `logoSrc` (`/brand/logo.svg`, where the Factory puts the approved logo) and `logoSize` (it reads `PRODUCT_CONFIG.brand.logoSize`, which the Factory reads from that file at the brand's approval) in `core/config/brand.config.ts`: never type a size of the logo.
2. Make `ShellLayout` the parent route of the product's screens (`fe-ui-patterns` → Layouts of the shell); full-screen pages stay beside it.
3. Translate `LAYOUT_TEXT` and the `NAV_ITEMS` labels (FE-TEXT-01).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
