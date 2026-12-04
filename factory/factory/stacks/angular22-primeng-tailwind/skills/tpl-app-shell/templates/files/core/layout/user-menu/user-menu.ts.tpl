import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HeaderUser } from '../models/header-user.model';
import { LAYOUT_LINKS } from '../layout.config';
import { LAYOUT_TEXT } from '../layout.constants';
import { Icon } from '@shared/ui/icon/icon';

let nextId = 0;

/**
 * The signed-in user's menu in the header (reference: the restaurant's profile menu): a user icon
 * that opens on hover with a mouse and on a click or a tap (DEF-UI-03) a panel with the name, role
 * and e-mail, the profile link and sign-out. A click while the hover has opened it keeps it open
 * (run-8: the first click closed what the hover had opened); it closes on a further click, when the
 * pointer and the focus leave it, on a click outside and on Escape.
 */
@Component({
  selector: '__prefix__-user-menu',
  imports: [Icon, RouterLink],
  templateUrl: './user-menu.html',
  host: {
    class: 'relative',
    '(document:click)': 'hideOnClickOutside($event)',
    '(mouseenter)': 'openOnHover()',
    '(mouseleave)': 'hide()',
    '(focusout)': 'hideWhenFocusLeaves($event)',
    '(keydown.escape)': 'closeToTrigger()',
  },
})
export class UserMenu {
  readonly user = input.required<HeaderUser>();
  readonly signedOut = output<void>();

  protected readonly text = LAYOUT_TEXT;
  protected readonly profileLink = LAYOUT_LINKS.profile;
  protected readonly panelId = `__prefix__-user-menu-${nextId++}`;
  protected readonly open = signal(false);
  /** The hover opened the menu and no click has come since: the next click keeps it open. */
  private openedByHover = false;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');

  protected hide(): void {
    this.openedByHover = false;
    this.open.set(false);
  }

  protected openOnHover(): void {
    if (this.open()) return;
    this.openedByHover = true;
    this.open.set(true);
  }

  protected toggle(): void {
    if (this.openedByHover) {
      this.openedByHover = false;
      return;
    }
    this.open.update(isOpen => !isOpen);
  }

  protected hideOnClickOutside(event: MouseEvent): void {
    if (!event.composedPath().includes(this.host.nativeElement)) this.hide();
  }

  protected hideWhenFocusLeaves(event: FocusEvent): void {
    if (!this.host.nativeElement.contains(event.relatedTarget as Node | null)) this.hide();
  }

  protected closeToTrigger(): void {
    this.hide();
    this.trigger().nativeElement.focus();
  }

  protected signOut(): void {
    this.hide();
    this.signedOut.emit();
  }
}
