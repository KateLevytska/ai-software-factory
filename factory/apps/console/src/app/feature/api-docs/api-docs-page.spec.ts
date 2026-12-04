import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ContractView, PreviewService } from '@contracts';
import { of } from 'rxjs';
import { computed, signal } from '@angular/core';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { ApiDocsPage } from './api-docs-page';
import { API_DOCS_TEXT } from './models/api-docs.constants';
import { PreviewServiceName, PreviewServiceState } from '@contracts';

const buildBackend = (state: PreviewService['state']): PreviewService => ({
  name: PreviewServiceName.Backend,
  state,
  url: 'http://localhost:3000',
  root: 'backend/',
  startedAt: null,
  detail: null,
  log: [],
});

const contract: ContractView = {
  available: true,
  file: 'contracts/openapi.yaml',
  reason: null,
  backend: buildBackend(PreviewServiceState.Running),
  contract: {
    info: { title: 'Hotel booking', version: '1.0.0' },
    paths: {
      '/health': {
        get: { tags: ['support'], summary: 'Health', responses: { '200': { description: 'OK' } } },
      },
    },
  },
};

const tasks = signal([{ id: 'B-01', state: 'DONE', operations: ['GET /health'] }] as never[]);

describe('ApiDocsPage', () => {
  let fixture: ComponentFixture<ApiDocsPage>;
  const api = {
    loadContract: vi.fn(() => of(contract)),
    tryRequest: vi.fn(() =>
      of({
        status: 200,
        statusText: 'OK',
        contentType: 'application/json',
        body: '{"status":"ok"}',
        durationMs: 4,
        url: 'http://localhost:3000/health',
      })
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [ApiDocsPage],
      providers: [
        provideRouter([]),
        { provide: FactoryApiService, useValue: api },
        { provide: FactoryStateService, useValue: { tasks: computed(() => tasks()) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ApiDocsPage);
  });

  it('lists the operations of the contract by tag and sends one to the running backend', async () => {
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Hotel booking · 1.0.0');
    expect(page.querySelector('[data-readiness]')?.getAttribute('data-readiness')).toBe('ready');
    expect(page.textContent).toContain('support');
    expect(page.querySelector('[data-operation="GET /health"]')).not.toBeNull();
    const send = [...page.querySelectorAll<HTMLButtonElement>('button')].find(element =>
      element.textContent?.includes(API_DOCS_TEXT.send)
    )!;
    send.click();
    await fixture.whenStable();
    expect(api.tryRequest).toHaveBeenCalledWith({
      method: 'GET',
      path: '/health',
      body: null,
      headers: {},
    });
    expect(page.textContent).toContain('200 OK');
    expect(page.textContent).toContain('"status": "ok"');
  });

  it('says why there are no docs yet', async () => {
    // The page loads the contract when it is created: create it again with the empty answer.
    api.loadContract.mockReturnValueOnce(
      of({ ...contract, available: false, contract: null, reason: 'There is no API contract yet' })
    );
    fixture = TestBed.createComponent(ApiDocsPage);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('There is no API contract yet');
  });
});
