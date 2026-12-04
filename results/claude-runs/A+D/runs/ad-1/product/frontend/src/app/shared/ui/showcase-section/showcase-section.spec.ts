import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LoadStatus } from '@shared/models/load-status.enum';
import { ShowcaseSection } from './showcase-section';

const TEXTS = {
  loading: 'Loading hotels',
  empty: 'No hotels yet.',
  failed: 'Hotels did not load.',
  retry: 'Try again',
};

describe('ShowcaseSection', () => {
  let fixture: ComponentFixture<ShowcaseSection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShowcaseSection],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(ShowcaseSection);
    fixture.componentRef.setInput('heading', 'Popular');
    fixture.componentRef.setInput('accent', 'hotels');
    fixture.componentRef.setInput('allLabel', 'All hotels');
    fixture.componentRef.setInput('allLink', '/hotels');
    fixture.componentRef.setInput('texts', TEXTS);
    fixture.componentRef.setInput('status', LoadStatus.Loading);
    await fixture.whenStable();
  });

  it('names the section by its heading and links to the full list', () => {
    const element: HTMLElement = fixture.nativeElement;
    const heading = element.querySelector('h2');
    expect(heading?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Popular hotels');
    expect(element.querySelector('section')?.getAttribute('aria-labelledby')).toBe(heading?.id);
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/hotels');
  });

  it('shows placeholders of one mosaic while loading', () => {
    const status: HTMLElement = fixture.nativeElement.querySelector('[role="status"]');
    expect(status.getAttribute('aria-label')).toBe(TEXTS.loading);
    expect(status.children).toHaveLength(4);
  });

  it('says when the list is empty', async () => {
    fixture.componentRef.setInput('status', LoadStatus.Empty);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(TEXTS.empty);
  });

  it('offers a retry when the list failed', async () => {
    let retried = false;
    fixture.componentInstance.retry.subscribe(() => (retried = true));
    fixture.componentRef.setInput('status', LoadStatus.Failed);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      TEXTS.failed
    );
    fixture.nativeElement.querySelector('[role="alert"] button').click();
    expect(retried).toBe(true);
  });
});
