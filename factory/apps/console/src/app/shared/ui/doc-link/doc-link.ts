import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';
import { DOCS_TAB_PARAM, findDocsTab } from '@shared/models/docs.constants';

/** A rule or use case id that opens it in the documentation (24.11, like a Jira link). */
@Component({
  selector: 'fc-doc-link',
  imports: [RouterLink],
  template: `<a
    class="text-link"
    [routerLink]="docs"
    [queryParams]="query()"
    [fragment]="id()"
    [attr.data-doc]="id()"
    >{{ id() }}</a
  >`,
})
export class DocLink {
  readonly id = input.required<string>();

  protected readonly docs = ['/', AppRoute.Docs];
  protected readonly query = computed(() => ({ [DOCS_TAB_PARAM]: findDocsTab(this.id()) }));
}
