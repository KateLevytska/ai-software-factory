import { Component, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';

/**
 * The design system's link (`ht-link`): an action written as a link — «Забули пароль?», «Зареєструватися» —
 * an `<a>` that navigates to the route in `link` (router commands), its words are the content. The host
 * has no box of its own, so the `<a>` is the root.
 */
@Component({
  selector: 'ht-link',
  imports: [RouterLink],
  templateUrl: './link.html',
  host: { class: 'contents' },
})
export class Link {
  /** The route the link opens, as router commands. */
  readonly link = input.required<readonly string[]>();
  /** Its query (the page a visitor wanted, carried from sign-in to registration and back). */
  readonly queryParams = input<Params>({});
}
