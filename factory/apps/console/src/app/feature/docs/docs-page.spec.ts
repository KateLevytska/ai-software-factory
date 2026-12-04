import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { DocLinkVia, RuleFamily, TaskState, type ProductDocs } from '@contracts';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { DocsTab } from '@shared/models/docs.constants';
import { DocsPage } from './docs-page';

const DOCS: ProductDocs = {
  useCases: [
    {
      id: 'UC-1',
      title: 'Search rooms',
      actor: 'GUEST',
      acceptance: ['finds free rooms'],
      rules: ['BKG-INV-003'],
      tasks: [{ id: 'B-05', title: 'Search', state: TaskState.Done, via: DocLinkVia.Task }],
    },
  ],
  rules: [
    {
      id: 'BKG-INV-003',
      family: RuleFamily.Domain,
      title: 'Valid period',
      text: 'start < end',
      source: 'factory/domains/booking/invariants.md',
      tasks: [{ id: 'F-04', title: 'Dates', state: TaskState.Done, via: DocLinkVia.Finding }],
    },
    {
      id: 'FE-TW-03',
      family: RuleFamily.Convention,
      title: 'auto',
      text: 'Colours are tokens.',
      source: 'factory/stacks/angular22-primeng-tailwind/conventions/12-tailwind.md',
      tasks: [],
    },
  ],
  decisions: [],
};

describe('DocsPage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocsPage],
      providers: [
        provideRouter([{ path: 'docs', component: DocsPage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FactoryStateService, useValue: { version: signal(0) } },
      ],
    }).compileComponents();
  });

  it('lists the use cases with their tasks, and the rules of one family on the rules tab', async () => {
    const fixture = TestBed.createComponent(DocsPage);
    // httpResource sends its request when the app ticks, not when the page is created.
    TestBed.tick();
    TestBed.inject(HttpTestingController)
      .expectOne(request => request.url.endsWith('/docs'))
      .flush(DOCS);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[data-use-case="UC-1"]')?.textContent).toContain('B-05');
    await TestBed.inject(Router).navigate(['/docs'], { queryParams: { tab: DocsTab.Rules } });
    await fixture.whenStable();
    expect(element.querySelector('[data-rule="BKG-INV-003"]')?.textContent).toContain('F-04');
    (element.querySelector('[data-filter="conventions"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(element.querySelector('[data-rule="BKG-INV-003"]')).toBeNull();
    expect(element.querySelector('[data-rule="FE-TW-03"]')).not.toBeNull();
  });
});
