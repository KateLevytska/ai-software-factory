import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { Breadcrumb } from 'primeng/breadcrumb';
import { BreadcrumbItem } from '@shared/models/breadcrumb-item.model';
import { Icon } from '@shared/ui/icon/icon';
import { buildBreadcrumbsPt } from '@shared/utils/build-breadcrumbs-pt.util';
import { BREADCRUMBS_PARTS } from './breadcrumbs.constants';

/**
 * The design system's breadcrumbs (`ht-breadcrumbs`, PrimeNG `p-breadcrumb`): «Готелі / <hotel>» — the
 * steps are the `items`, each with a link but the last, which is the page itself. The library draws
 * the `nav`, the list and the separators; the template's classes reach them through `pt`.
 */
@Component({
  selector: 'ht-breadcrumbs',
  imports: [Breadcrumb, RouterLink, Icon],
  templateUrl: './breadcrumbs.html',
  host: { class: 'contents' },
})
export class Breadcrumbs {
  /** The steps in order, the page itself last. */
  readonly items = input.required<readonly BreadcrumbItem[]>();

  protected readonly parts = BREADCRUMBS_PARTS;
  protected readonly steps = computed<MenuItem[]>(() =>
    this.items().map(({ label, link }) => ({ label, routerLink: link as string[] | undefined }))
  );
  protected readonly pt = computed(() => buildBreadcrumbsPt(this.items().length));
}
