import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { fromEvent, map, startWith } from 'rxjs';
import { Drawer } from 'primeng/drawer';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { MobileMenuVariant } from '@shared/models/mobile-menu-variant.enum';
import { BrandLogoImage } from '@shared/ui/brand-logo-image/brand-logo-image';
import { Button } from '@shared/ui/button/button';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { MOBILE_MENU_CONFIG } from './mobile-menu.config';
import {
  IN_FLOW_MENU_STYLE,
  MENU_FOCUSABLE_CONTROL,
  MOBILE_MENU_PARTS,
} from './mobile-menu.constants';

let nextMenuId = 0;

/**
 * The menu of narrow and medium screens (`ht-mobile-menu`, PrimeNG `p-drawer`): the logo and a close
 * button, the menu's links, and at the bottom the actions. Up to `ui.menu.fullScreenMaxPx` it is the
 * whole screen, above it (up to the header's `nav` width) a panel half the width sliding in from the
 * right; a screen may fix the variant. It closes on the close button, the mask and Escape. While it
 * is open the focus is inside it — on the close button as it opens, kept there by the library's trap
 * when Tab leaves the first or the last control — and goes back to what had it when the menu closes.
 * The focus is looked for inside this menu's own element and given with `preventScroll`: the page
 * under the menu stays where it is, whatever other menus (the gallery's samples) lie in it; the
 * library hides the page's scrollbar while the menu is open. The links are the default slot (plain
 * `<a>`), the actions the slot `actions`.
 */
@Component({
  selector: 'ht-mobile-menu',
  imports: [BrandLogoImage, Button, Drawer, Icon],
  templateUrl: './mobile-menu.html',
})
export class MobileMenu {
  readonly open = model(false);
  /** Fixed by a screen that shows one drawing; otherwise the width of the screen decides. */
  readonly variant = input<MobileMenuVariant | null>(null);
  /** Shown where it is, not over the page: the gallery draws both variants at once. */
  readonly inFlow = input(false);

  protected readonly text = MENU_TEXT;
  protected readonly iconVariant = ButtonVariant.Icon;
  private readonly rootId = `ht-mobile-menu-${nextMenuId++}`;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  /** What had the focus when the menu opened: the menu button of the header. */
  private opener: HTMLElement | null = null;
  private isOpened = false;
  private readonly fullScreenQuery = window.matchMedia(MOBILE_MENU_CONFIG.fullScreenQuery);
  private readonly fullScreen = toSignal(
    fromEvent<MediaQueryListEvent>(this.fullScreenQuery, 'change').pipe(
      map(change => change.matches),
      startWith(this.fullScreenQuery.matches)
    ),
    { requireSync: true }
  );
  protected readonly parts = computed(() => {
    const fixed = this.variant();
    const shown =
      fixed ?? (this.fullScreen() ? MobileMenuVariant.Default : MobileMenuVariant.Drawer);
    const parts = MOBILE_MENU_PARTS[shown];
    return {
      root: {
        id: this.rootId,
        class: parts.root,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': MENU_TEXT.menu,
        style: this.inFlow() ? IN_FLOW_MENU_STYLE : undefined,
      },
      header: { class: parts.header },
      content: { class: parts.content, role: 'navigation', 'aria-label': MENU_TEXT.mainNav },
      footer: { class: parts.footer },
    };
  });

  constructor() {
    // What has the focus is noted before the menu renders, so it can go back there on closing.
    effect(() => {
      const isOpen = this.open();
      untracked(() => (isOpen ? this.noteOpener() : this.returnFocus()));
    });
    inject(DestroyRef).onDestroy(() => this.returnFocus());
  }

  /** The menu has shown: the focus goes to its first control, once its controls are drawn. */
  protected focusFirstControl(): void {
    if (this.inFlow()) return;
    afterNextRender(
      () =>
        this.document
          .getElementById(this.rootId)
          ?.querySelector<HTMLElement>(MENU_FOCUSABLE_CONTROL)
          ?.focus({ preventScroll: true }),
      { injector: this.injector }
    );
  }

  protected close(): void {
    this.open.set(false);
  }

  private noteOpener(): void {
    if (this.inFlow() || this.isOpened) return;
    const active = this.document.activeElement;
    this.opener = active instanceof HTMLElement ? active : null;
    this.isOpened = true;
  }

  private returnFocus(): void {
    if (!this.isOpened) return;
    this.isOpened = false;
    if (this.opener?.isConnected) this.opener.focus({ preventScroll: true });
    this.opener = null;
  }
}
