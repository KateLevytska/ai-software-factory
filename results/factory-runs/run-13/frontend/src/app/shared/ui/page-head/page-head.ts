import { Component } from '@angular/core';

/**
 * The design system's page head (`ht-page-head`): the page's `h1` (slot `title`) and the line under
 * it that says what the page is for (slot `lead`). The host has no box of its own, so the `<header>`
 * is the root.
 */
@Component({
  selector: 'ht-page-head',
  templateUrl: './page-head.html',
  host: { class: 'contents' },
})
export class PageHead {}
