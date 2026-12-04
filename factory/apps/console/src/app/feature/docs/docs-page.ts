import { Component, afterRenderEffect, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { DocLinkVia, type DocRule, type DocTaskLink, type ProductDocs } from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { buildTaskDetailsUrl } from '@core/routing/app-routes.constants';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { DOCS_TAB_PARAM, DocsTab } from '@shared/models/docs.constants';
import { DocLink } from '@shared/ui/doc-link/doc-link';
import { DOCS_TEXT, FILTER_FAMILY, RulesFilter } from './models/docs.constants';

const TAB_VALUES: readonly string[] = Object.values(DocsTab);

const matches = (words: readonly string[], text: string): boolean =>
  words.every(word => text.includes(word));

const describeTasks = (tasks: readonly DocTaskLink[]) =>
  tasks.map(task => ({ ...task, url: buildTaskDetailsUrl(task.id) }));

/**
 * The product's documentation (24.11): its use cases and its rules — the domain's invariants, the
 * Factory's defaults, the architecture's decisions and the code conventions — each linked to the
 * tasks that build it or cite it. A link to `#<id>` opens that entry, like a Jira link.
 */
@Component({
  selector: 'fc-docs-page',
  imports: [DocLink, RouterLink],
  // The page is the flex column itself: its states are top-level guards (FE-CQ-03).
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './docs-page.html',
})
export class DocsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly text = DOCS_TEXT;
  protected readonly DocsTab = DocsTab;
  protected readonly Finding = DocLinkVia.Finding;
  protected readonly docs = inject(FactoryApiService).createDocsResource(
    inject(FactoryStateService).version
  );
  protected readonly tab = toSignal(
    this.route.queryParamMap.pipe(
      map(params => params.get(DOCS_TAB_PARAM) ?? ''),
      map(value => (TAB_VALUES.includes(value) ? (value as DocsTab) : DocsTab.UseCases))
    ),
    { initialValue: DocsTab.UseCases }
  );
  /** The entry a link opened: highlighted and scrolled to once the docs are read. */
  protected readonly target = toSignal(this.route.fragment, { initialValue: null });
  protected readonly filter = signal(RulesFilter.All);
  protected readonly query = signal('');

  protected readonly tabs = computed(() =>
    Object.values(DocsTab).map(id => ({
      id,
      label: this.text.tabs[id],
      selected: id === this.tab(),
    }))
  );
  protected readonly filters = computed(() =>
    Object.values(RulesFilter).map(id => ({
      id,
      label: this.text.filters[id],
      selected: id === this.filter(),
    }))
  );
  private readonly loaded = computed<ProductDocs | null>(() => this.docs.value() ?? null);
  private readonly words = computed(() => this.query().toLowerCase().split(/\s+/).filter(Boolean));
  protected readonly useCases = computed(() =>
    (this.loaded()?.useCases ?? [])
      .filter(useCase =>
        matches(this.words(), `${useCase.id} ${useCase.title} ${useCase.actor}`.toLowerCase())
      )
      .map(useCase => ({ ...useCase, tasks: describeTasks(useCase.tasks) }))
  );
  protected readonly rules = computed(() =>
    (this.loaded()?.rules ?? [])
      .filter(rule => this.isShown(rule))
      .map(rule => ({ ...rule, tasks: describeTasks(rule.tasks) }))
  );
  protected readonly decisions = computed(() => {
    const filter = this.filter();
    if (filter !== RulesFilter.All && filter !== RulesFilter.Architecture) return [];
    return (this.loaded()?.decisions ?? []).filter(decision =>
      matches(this.words(), `${decision.topic} ${decision.decision}`.toLowerCase())
    );
  });
  protected readonly message = computed(() => {
    if (this.docs.isLoading()) return this.text.loading;
    if (this.docs.error()) return this.text.failed;
    return this.docs.value() === null ? this.text.none : '';
  });

  constructor() {
    // A link to #<id> opens that entry once it is on the page.
    afterRenderEffect(() => {
      const target = this.target();
      if (target && this.loaded()) document.getElementById(target)?.scrollIntoView();
    });
  }

  protected chooseTab(tab: DocsTab): void {
    void this.router.navigate([], {
      queryParams: { [DOCS_TAB_PARAM]: tab },
      queryParamsHandling: 'merge',
    });
  }

  private isShown(rule: DocRule): boolean {
    const filter = this.filter();
    if (filter === RulesFilter.Architecture) return false;
    const family = FILTER_FAMILY[filter];
    if (family && rule.family !== family) return false;
    return matches(this.words(), `${rule.id} ${rule.title} ${rule.text}`.toLowerCase());
  }
}
