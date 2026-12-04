import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type IconName =
  | 'arrow-right'
  | 'bars'
  | 'bell'
  | 'calendar'
  | 'check'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'eye'
  | 'eye-slash'
  | 'images'
  | 'map-marker'
  | 'sign-out'
  | 'star-fill'
  | 'times'
  | 'user';

/** An icon of the brand set (public/brand/icons), drawn in the current text colour. */
@Component({
  selector: 'ht-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'yc-icon',
    'aria-hidden': 'true',
    '[style.width]': 'size()',
    '[style.height]': 'size()',
    '[style.mask-image]': 'url()',
    '[style.-webkit-mask-image]': 'url()',
  },
  template: '',
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input('1.25rem');
  protected readonly url = computed(() => `url(/brand/icons/${this.name()}.svg)`);
}
