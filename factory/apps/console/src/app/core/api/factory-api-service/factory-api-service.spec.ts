import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FactoryApiService } from './factory-api-service';
import { HumanDecisionKind } from '@contracts';

describe('FactoryApiService', () => {
  let api: FactoryApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(FactoryApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts a human decision for a task', () => {
    api.decide('F-01', { kind: HumanDecisionKind.Correct, comment: 'warmer accent' }).subscribe();
    const req = http.expectOne('/api/tasks/F-01/decisions');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ kind: 'correct', comment: 'warmer accent' });
    req.flush({});
  });

  it('asks for variants of a brand item and takes one (run-8 BUG-38)', () => {
    api.requestBrandVariants('D-01', { item: 'icon:search', prompt: 'rounder' }).subscribe();
    const ask = http.expectOne('/api/tasks/D-01/brand/variants');
    expect(ask.request.method).toBe('POST');
    expect(ask.request.body).toEqual({ item: 'icon:search', prompt: 'rounder' });
    ask.flush({});
    api.chooseBrandVariant('D-01', { variantsTaskId: 'D-07', variantId: 'v2' }).subscribe();
    const choice = http.expectOne('/api/tasks/D-01/brand/variants/choice');
    expect(choice.request.body).toEqual({ variantsTaskId: 'D-07', variantId: 'v2' });
    choice.flush({});
  });

  it('starts, pauses and resets the factory', () => {
    api.start().subscribe();
    api.pause().subscribe();
    api.reset().subscribe();
    for (const path of ['start', 'pause', 'reset'])
      http.expectOne(`/api/factory/${path}`).flush({});
  });

  it('deletes an experiment of the Agent lab', () => {
    api.deleteExperiment('LAB-05').subscribe();
    const req = http.expectOne('/api/lab/experiments/LAB-05');
    expect(req.request.method).toBe('DELETE');
    req.flush({});
  });

  it('builds the stream URL from the environment', () => {
    expect(api.buildStreamUrl()).toBe('/api/events/stream');
  });
});
