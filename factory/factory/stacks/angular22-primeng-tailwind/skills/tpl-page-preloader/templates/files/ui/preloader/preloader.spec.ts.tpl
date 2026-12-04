import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRELOADER_CONFIG } from '../../config/preloader.config';
import { PRELOADER_TEXT } from '../../models/preloader.constants';
import { Preloader } from './preloader';

const CONTENT = 'The loaded page';

@Component({
  imports: [Preloader],
  template: `<__prefix__-preloader [loading]="loading()"><p>The loaded page</p></__prefix__-preloader>`,
})
class Host {
  readonly loading = signal(true);
}

describe('Preloader', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const setUp = () => {
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    fixture.detectChanges();
  };
  const wait = (ms: number) => {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  };
  const finishLoading = () => {
    fixture.componentInstance.loading.set(false);
    fixture.detectChanges();
  };
  const findStatus = () => element.querySelector<HTMLElement>('[role="status"]');
  const findContent = () => element.querySelector<HTMLElement>('p')?.parentElement;
  const showLoader = () => wait(PRELOADER_CONFIG.showDelayMs);

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows the brand's own logo with a status role and a visually hidden label", () => {
    setUp();
    showLoader();

    const status = findStatus();
    expect(status?.querySelector('.sr-only')?.textContent).toBe(PRELOADER_TEXT.label);
    const logo = status?.querySelector('img');
    expect(logo?.getAttribute('src')).toBe(PRELOADER_CONFIG.logoSrc);
    expect(logo?.getAttribute('alt')).toBe('');
  });

  it('pulses the logo for the configured time', () => {
    setUp();
    showLoader();

    const logo = findStatus()?.querySelector('img');
    expect(logo?.classList).toContain('animate-preloader-pulse');
    expect(logo?.style.animationDuration).toBe(`${PRELOADER_CONFIG.pulseMs}ms`);
  });

  it('a logo that does not load leaves no empty frame', () => {
    setUp();
    showLoader();

    const logo = findStatus()?.querySelector('img');
    logo?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(logo?.classList).toContain('hidden');
    expect(findStatus()?.textContent).toContain(PRELOADER_TEXT.label);
  });

  it('centres the mark in the content area it wraps', () => {
    setUp();
    showLoader();

    expect(findStatus()?.classList).toContain('absolute');
    expect(findStatus()?.classList).toContain('inset-x-0');
    expect(findStatus()?.classList).toContain('items-center');
    expect(findStatus()?.classList).toContain('justify-center');
  });

  it('shows nothing during the delay, then fades in', () => {
    setUp();
    wait(PRELOADER_CONFIG.showDelayMs - 1);
    expect(findStatus()).toBeNull();

    wait(1);
    expect(findStatus()?.classList).toContain('animate-preloader-in');
    expect(findStatus()?.style.animationDuration).toBe(`${PRELOADER_CONFIG.fadeMs}ms`);
  });

  it('a quick answer shows no preloader and the content is there at once', () => {
    setUp();
    wait(PRELOADER_CONFIG.showDelayMs - 1);
    finishLoading();
    wait(PRELOADER_CONFIG.minVisibleMs);

    expect(findStatus()).toBeNull();
    expect(findContent()?.hasAttribute('inert')).toBe(false);
    expect(findContent()?.classList).not.toContain('opacity-0');
  });

  it('keeps the loading content out of reach while the preloader is shown', () => {
    setUp();
    showLoader();

    expect(findContent()?.hasAttribute('inert')).toBe(true);
    expect(findContent()?.classList).toContain('opacity-0');
  });

  it('stays the minimum time when the answer comes right after it showed', () => {
    setUp();
    showLoader();
    wait(PRELOADER_CONFIG.minVisibleMs - 1);
    finishLoading();
    expect(findStatus()?.classList).not.toContain('opacity-0');
    expect(findContent()?.classList).toContain('opacity-0');

    wait(1);
    expect(findStatus()?.classList).toContain('opacity-0');
  });

  it('fades out as the content fades in, then removes the preloader', () => {
    setUp();
    showLoader();
    wait(PRELOADER_CONFIG.minVisibleMs);
    finishLoading();

    expect(findStatus()?.classList).toContain('opacity-0');
    expect(findStatus()?.classList).toContain('transition-opacity');
    expect(findContent()?.classList).not.toContain('opacity-0');
    expect(findContent()?.hasAttribute('inert')).toBe(false);
    expect(findContent()?.classList).toContain('transition-opacity');

    wait(PRELOADER_CONFIG.fadeMs);
    expect(findStatus()).toBeNull();
    expect(element.textContent).toContain(CONTENT);
  });

  it('holds the height of the loader so the page does not jump when it appears', () => {
    setUp();
    showLoader();
    expect(element.querySelector('__prefix__-preloader')?.classList).toContain('min-h-80');

    wait(PRELOADER_CONFIG.minVisibleMs);
    finishLoading();
    wait(PRELOADER_CONFIG.fadeMs);
    expect(element.querySelector('__prefix__-preloader')?.classList).not.toContain('min-h-80');
  });

  it('keeps the mark in the top box it appeared in, however tall the content gets', () => {
    setUp();
    showLoader();
    const tall = document.createElement('div');
    tall.style.height = '4000px';
    findContent()?.append(tall);
    finishLoading();

    const status = findStatus();
    expect(status?.classList).toContain('top-0');
    expect(status?.classList).toContain('h-80');
    expect(status?.classList).toContain('inset-x-0');
    expect(status?.classList).not.toContain('inset-0');
    expect(status?.classList).not.toContain('inset-y-0');
    expect(status?.classList).not.toContain('bottom-0');
    expect(element.querySelector('__prefix__-preloader')?.classList).toContain('min-h-80');
  });

  it('with reduced motion the logo does not pulse and nothing fades', () => {
    setUp();
    showLoader();

    const status = findStatus();
    expect(status?.classList).toContain('motion-reduce:animate-none');
    expect(status?.classList).toContain('motion-reduce:transition-none');
    expect(status?.querySelector('img')?.classList).toContain('motion-reduce:animate-none');
    expect(findContent()?.classList).toContain('motion-reduce:transition-none');
  });

  it('with reduced motion it is still shown and announced, then gives way to the content', () => {
    setUp();
    showLoader();
    expect(findStatus()?.textContent).toContain(PRELOADER_TEXT.label);

    wait(PRELOADER_CONFIG.minVisibleMs);
    finishLoading();
    expect(findContent()?.hasAttribute('inert')).toBe(false);
    wait(PRELOADER_CONFIG.fadeMs);
    expect(findStatus()).toBeNull();
  });
});
