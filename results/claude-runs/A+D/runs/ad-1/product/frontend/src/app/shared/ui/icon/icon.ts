import { Component, computed, input } from '@angular/core';

/** The element of an icon's file that is drawn: every file of the brand's folder has this id. */
const ICON_ID = 'icon';
/** Where the designer exports the icons the mockups name (one folder, FE-UI-07). */
const ICON_FOLDER = '/brand/icons/';
const ICON_EXTENSION = '.svg';

/**
 * An icon of the brand's folder by its name (`frontend/public/brand/icons/<name>.svg`), decorative,
 * in the colour of the text beside it: the file's `#icon` is drawn with `currentColor`, so it follows
 * its surface (DEF-DS-05). One component draws every icon — no case per icon, no PrimeIcons import.
 */
@Component({
  selector: 'ht-icon',
  template: `<svg class="size-full" aria-hidden="true"><use [attr.href]="href()" /></svg>`,
  host: { class: 'inline-block size-[1em] shrink-0' },
})
export class Icon {
  /** The icon's name: the file `<name>.svg` of the brand's folder. */
  readonly name = input.required<string>();

  protected readonly href = computed(
    () => `${ICON_FOLDER}${this.name()}${ICON_EXTENSION}#${ICON_ID}`
  );
}
