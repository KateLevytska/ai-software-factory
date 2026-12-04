import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Popover } from 'primeng/popover';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { Icon } from '@shared/ui/icon/icon';
import { UserMenuPanel } from '@shared/ui/user-menu-panel/user-menu-panel';
import {
  FIRST_MENU_ITEM,
  KEYBOARD_CLICK_DETAIL,
  MOUSE_POINTER,
  USER_MENU_POPOVER_PT,
  USER_MENU_TRIGGER_CLASS,
} from './user-menu.constants';
import { USER_MENU_CONFIG } from './user-menu.config';

/**
 * The user icon of the header (`ht-user-menu`) and the panel it opens (`ht-user-menu-panel` in a
 * PrimeNG popover over the page). The panel opens on hover with a mouse and on a click or a tap; a
 * click while the hover has opened it keeps it open (the first click used to close what the hover
 * had opened); it closes when the pointer and the focus leave, on a click outside and on Escape.
 * Only a mouse hovers: a finger's `pointerleave` comes before its click, so it never closes the
 * menu it has just tapped open. Opened with the keyboard, the focus moves to the panel's first item,
 * since the panel lies at the end of the page and Tab from the icon would lead past it. The name,
 * the role and the e-mail come in; «Вийти» goes out.
 */
@Component({
  selector: 'ht-user-menu',
  imports: [Icon, Popover, UserMenuPanel],
  templateUrl: './user-menu.html',
  host: { class: 'contents', '(document:keydown.escape)': 'focusTriggerWhenOpen()' },
})
export class UserMenu {
  readonly fullName = input.required<string>();
  readonly role = input.required<string>();
  readonly email = input.required<string>();
  readonly signOutRequested = output<void>();

  protected readonly text = MENU_TEXT;
  protected readonly triggerClass = USER_MENU_TRIGGER_CLASS;
  protected readonly popoverPt = USER_MENU_POPOVER_PT;
  protected readonly expanded = signal(false);
  /** The hover opened the panel and no click has come since: the next click keeps it open. */
  private openedByHover = false;
  /** The click that opens the panel came from the keyboard: the focus goes into it once it shows. */
  private focusFirstItemOnShow = false;
  private leaveTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly popover = viewChild.required(Popover);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild.required(UserMenuPanel, { read: ElementRef });

  private readonly stopTimerOnDestroy = inject(DestroyRef).onDestroy(() => this.cancelClose());

  protected openOnHover(event: Event): void {
    this.cancelClose();
    if (this.expanded() || !this.isMouse(event)) return;
    this.openedByHover = true;
    this.popover().show(event, this.trigger().nativeElement);
  }

  protected toggle(event: Event): void {
    this.cancelClose();
    if (this.openedByHover) {
      this.openedByHover = false;
      return;
    }
    this.focusFirstItemOnShow = (event as MouseEvent).detail === KEYBOARD_CLICK_DETAIL;
    this.popover().toggle(event, this.trigger().nativeElement);
  }

  /** The mouse left the icon or the panel: it closes unless it arrives at the other one in time. */
  protected scheduleClose(event: Event): void {
    if (!this.isMouse(event)) return;
    this.cancelClose();
    this.leaveTimer = setTimeout(() => this.popover().hide(), USER_MENU_CONFIG.leaveDelayMs);
  }

  protected cancelClose(): void {
    clearTimeout(this.leaveTimer);
  }

  protected hideWhenFocusLeaves(event: FocusEvent): void {
    const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
    if (next === this.trigger().nativeElement || next?.closest('ht-user-menu-panel')) return;
    this.popover().hide();
  }

  protected signOut(): void {
    this.popover().hide();
    this.signOutRequested.emit();
  }

  protected markShown(): void {
    this.expanded.set(true);
    if (!this.focusFirstItemOnShow) return;
    this.focusFirstItemOnShow = false;
    (this.panel().nativeElement as HTMLElement)
      .querySelector<HTMLElement>(FIRST_MENU_ITEM)
      ?.focus();
  }

  protected markClosed(): void {
    this.openedByHover = false;
    this.focusFirstItemOnShow = false;
    this.expanded.set(false);
  }

  protected focusTriggerWhenOpen(): void {
    if (this.expanded()) this.trigger().nativeElement.focus();
  }

  private isMouse(event: Event): boolean {
    return (event as PointerEvent).pointerType === MOUSE_POINTER;
  }
}
