import { Directive, input } from '@angular/core';

/**
 * An image that exists only in the browser, such as the preview of a file just chosen (an object URL):
 * `<img [htLocalSrc]="url" …>`. `NgOptimizedImage` cannot draw such an address (it refuses a blob URL),
 * and there is nothing on a server to optimise.
 */
@Directive({
  selector: 'img[htLocalSrc]',
  host: { '[attr.src]': 'htLocalSrc()' },
})
export class LocalImageDirective {
  /** The address of the picture in the browser. */
  readonly htLocalSrc = input.required<string>();
}
