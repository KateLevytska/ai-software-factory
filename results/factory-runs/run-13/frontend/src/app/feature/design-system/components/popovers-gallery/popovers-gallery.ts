import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { Menu } from '@shared/ui/menu/menu';
import { NotificationBell } from '@shared/ui/notification-bell/notification-bell';
import { Popover } from '@shared/ui/popover/popover';
import {
  BELL_SAMPLES,
  MENU_SAMPLE_ACTIONS,
  POPOVER_SAMPLE_TEXT,
} from '../../models/popover-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the menu and the panels over the page: `ht-menu` where it is and as a popup under
 * its button, `ht-popover` opened under its trigger (a field with an error would keep it open), and
 * `ht-notification-bell` with unread notifications, with none and while the count is not known.
 */
@Component({
  selector: 'ht-popovers-gallery',
  imports: [Button, GalleryCell, GallerySection, Icon, Menu, NotificationBell, Popover],
  templateUrl: './popovers-gallery.html',
  host: { class: 'contents' },
})
export class PopoversGallery {
  protected readonly text = POPOVER_SAMPLE_TEXT;
  protected readonly actions = MENU_SAMPLE_ACTIONS;
  protected readonly bells = BELL_SAMPLES;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly menuOpen = signal(false);

  private readonly injector = inject(Injector);
  private readonly popover = viewChild.required(Popover);
  private readonly popoverSample = viewChild.required<ElementRef<HTMLElement>>('popoverSample');

  constructor() {
    // The sample shows the popover open, under its trigger: it is drawn, not waited for.
    afterNextRender(
      () => {
        const trigger = this.popoverSample().nativeElement.querySelector('button');
        if (trigger) this.popover().show(trigger);
      },
      { injector: this.injector }
    );
  }
}
