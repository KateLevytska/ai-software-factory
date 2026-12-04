import { Component } from '@angular/core';

/**
 * A section of an admin's form on glass (`ht-form-section`): an `h2` (slot `title`) and a grid of
 * fields, one column on phones and two from `sm`, tops aligned; a wide field sits in a
 * `sm:col-span-2` wrapper. The host has no box of its own, so the `<section>` is the root.
 */
@Component({
  selector: 'ht-form-section',
  templateUrl: './form-section.html',
  host: { class: 'contents' },
})
export class FormSection {}
