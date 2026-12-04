import { Component, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import type { ApprovalMockup } from '@contracts';
import {
  PROTOTYPE_FRAME_HEIGHT_PX,
  PROTOTYPE_TEXT,
  PrototypeWidth,
} from '@shared/models/prototype.constants';
import { SiteFrame } from '@shared/ui/site-frame/site-frame';

/**
 * A screen design's mockups to click through on its card (run-8: the owner could only look at
 * thumbnails): the live mockup of the chosen screen in the Product preview, at a phone or a
 * desktop width, its links leading to the other mockups like a prototype, and a new tab.
 */
@Component({
  selector: 'fc-prototype-viewer',
  imports: [SiteFrame],
  templateUrl: './prototype-viewer.html',
})
export class PrototypeViewer {
  readonly mockups = input.required<readonly ApprovalMockup[]>();

  private readonly sanitizer = inject(DomSanitizer);

  protected readonly text = PROTOTYPE_TEXT;
  protected readonly widths = [PrototypeWidth.Phone, PrototypeWidth.Desktop];
  protected readonly frameHeight = PROTOTYPE_FRAME_HEIGHT_PX;
  /** Only mockups the running preview serves can be clicked through. */
  protected readonly live = computed(() => this.mockups().filter(mockup => mockup.url));
  protected readonly chosenName = signal<string | null>(null);
  protected readonly width = signal(PrototypeWidth.Desktop);
  protected readonly chosen = computed(
    () => this.live().find(mockup => mockup.name === this.chosenName()) ?? this.live()[0] ?? null
  );
  /** The address comes from the Factory's own API (the preview's URL), never from a person. */
  protected readonly frameUrl = computed(() => {
    const url = this.chosen()?.url;
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });

  protected choose(name: string): void {
    this.chosenName.set(name);
  }

  protected chooseWidth(width: PrototypeWidth): void {
    this.width.set(width);
  }
}
