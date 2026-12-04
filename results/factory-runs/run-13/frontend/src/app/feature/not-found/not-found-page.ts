import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { LAYOUT_LINKS } from '@core/layout/layout.config';
import { NOT_FOUND_TEXT } from './models/not-found.constants';

/** The page of an unknown address: says it was not found and leads home. */
@Component({
  selector: 'ht-not-found-page',
  imports: [RouterLink, ButtonDirective],
  templateUrl: './not-found-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class NotFoundPage {
  protected readonly text = NOT_FOUND_TEXT;
  protected readonly homeLink = LAYOUT_LINKS.home;
}
