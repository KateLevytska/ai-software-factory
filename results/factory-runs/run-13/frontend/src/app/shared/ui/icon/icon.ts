import { Component, input } from '@angular/core';

/**
 * An icon of the brand's folder by its name (`frontend/public/brand/icons/<name>.svg`), decorative
 * unless it has a label, in the colour of the text beside it: the file's `#icon` is drawn with
 * `currentColor`, so it follows its surface (DEF-DS-05). One component draws every icon — no case per
 * icon, no PrimeIcons import; the designer exports each icon the mockups name into that one folder
 * (FE-UI-07).
 */
@Component({
  selector: 'ht-icon',
  template: `<svg
    class="size-full"
    [attr.aria-hidden]="label() ? null : 'true'"
    [attr.role]="label() ? 'img' : null"
    [attr.aria-label]="label() ?? null"
  >
    <use [attr.href]="'/brand/icons/' + name() + '.svg#icon'" />
  </svg>`,
  host: { class: 'inline-block shrink-0 [:where(&)]:size-[1em]' },
})
export class Icon {
  /** The icon's name: the file `<name>.svg` of the brand's folder. */
  readonly name = input.required<string>();
  /** The words of an icon that alone carries meaning; without them the icon only decorates. */
  readonly label = input<string>();
}
