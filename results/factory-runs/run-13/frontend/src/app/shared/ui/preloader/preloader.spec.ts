import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRELOADER_CONFIG } from '../../config/preloader.config';
import { PRELOADER_TEXT } from '../../models/preloader.constants';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { Preloader } from './preloader';

const CONTENT = 'The loaded page';

@Component({
  imports: [Preloader],
  template: `<ht-preloader [loading]="loading()"><p>The loaded page</p></ht-preloader>`,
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
  const findLoader = () => findStatus()?.parentElement;
  const findContent = () => element.querySelector<HTMLElement>('p')?.parentElement;
  const showLoader = () => wait(PRELOADER_CONFIG.showDelayMs);

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('F-10 AC-2: waits the configured delay and the loader of the product is its settings', () => {
    expect(PRELOADER_CONFIG.showDelayMs).toBe(PRODUCT_CONFIG.ui.loader.delayMs);
    expect(PRELOADER_CONFIG.minVisibleMs).toBe(PRODUCT_CONFIG.ui.loader.minimumMs);
  });

  it('F-10 AC-2: has a status role with a visually hidden label', () => {
    setUp();
    showLoader();

    const status = findStatus();
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.querySelector('.sr-only')?.textContent).toBe(PRELOADER_TEXT.label);
  });

  it("F-10 AC-1: draws the template's brand mark: two halves that pulse one after another in a frame", () => {
    setUp();
    showLoader();

    const status = findStatus();
    expect(status?.className).toBe('flex flex-1 items-center justify-center p-10');
    const mark = status?.querySelector('span.relative') as HTMLElement;
    expect(mark.className).toBe('relative block size-12');
    const parts = [...mark.children] as HTMLElement[];
    expect(parts).toHaveLength(3);
    expect(parts[0].className).toContain('left-0 w-1/2 animate-preloader-pulse bg-primary');
    expect(parts[0].className).toContain('[animation-delay:0s]');
    expect(parts[1].className).toContain('right-0 w-1/2 animate-preloader-pulse');
    expect(parts[1].className).toContain('[animation-delay:0.4s]');
    expect(parts[2].className).toBe('absolute inset-0 border-2 border-border');
    expect(status?.querySelector('img')).toBeNull();
  });

  it('F-10 AC-1: centres the mark in the content area it wraps', () => {
    setUp();
    showLoader();

    expect(findLoader()?.classList).toContain('absolute');
    expect(findLoader()?.classList).toContain('inset-x-0');
    // The status div's `flex-1` fills the wrapper only when the wrapper is a flex column.
    expect(findLoader()?.classList).toContain('flex');
    expect(findLoader()?.classList).toContain('flex-col');
    expect(findStatus()?.classList).toContain('flex-1');
    expect(findStatus()?.classList).toContain('items-center');
    expect(findStatus()?.classList).toContain('justify-center');
  });

  it('F-10 AC-2: shows nothing during the delay, then fades in', () => {
    setUp();
    wait(PRELOADER_CONFIG.showDelayMs - 1);
    expect(findStatus()).toBeNull();

    wait(1);
    expect(findLoader()?.classList).toContain('animate-preloader-in');
    expect(findLoader()?.style.animationDuration).toBe(`${PRELOADER_CONFIG.fadeMs}ms`);
  });

  it('F-10 AC-2: a quick answer shows no preloader and the content is there at once', () => {
    setUp();
    wait(PRELOADER_CONFIG.showDelayMs - 1);
    finishLoading();
    wait(PRELOADER_CONFIG.minVisibleMs);

    expect(findStatus()).toBeNull();
    expect(findContent()?.hasAttribute('inert')).toBe(false);
    expect(findContent()?.classList).not.toContain('opacity-0');
  });

  it('F-10 AC-2: keeps the loading content out of reach while the preloader is shown', () => {
    setUp();
    showLoader();

    expect(findContent()?.hasAttribute('inert')).toBe(true);
    expect(findContent()?.classList).toContain('opacity-0');
  });

  it('F-10 AC-2: stays the minimum time when the answer comes right after it showed', () => {
    setUp();
    showLoader();
    wait(PRELOADER_CONFIG.minVisibleMs - 1);
    finishLoading();
    expect(findLoader()?.classList).not.toContain('opacity-0');
    expect(findContent()?.classList).toContain('opacity-0');

    wait(1);
    expect(findLoader()?.classList).toContain('opacity-0');
  });

  it('F-10 AC-2: fades out as the content fades in, then removes the preloader', () => {
    setUp();
    showLoader();
    wait(PRELOADER_CONFIG.minVisibleMs);
    finishLoading();

    expect(findLoader()?.classList).toContain('opacity-0');
    expect(findLoader()?.classList).toContain('transition-opacity');
    expect(findContent()?.classList).not.toContain('opacity-0');
    expect(findContent()?.hasAttribute('inert')).toBe(false);
    expect(findContent()?.classList).toContain('transition-opacity');

    wait(PRELOADER_CONFIG.fadeMs);
    expect(findStatus()).toBeNull();
    expect(element.textContent).toContain(CONTENT);
  });

  it('F-10 AC-2: holds the height of the loader so the page does not jump when it appears', () => {
    setUp();
    showLoader();
    expect(element.querySelector('ht-preloader')?.classList).toContain('min-h-80');

    wait(PRELOADER_CONFIG.minVisibleMs);
    finishLoading();
    wait(PRELOADER_CONFIG.fadeMs);
    expect(element.querySelector('ht-preloader')?.classList).not.toContain('min-h-80');
  });

  it('F-10 AC-2: keeps the mark in the top box it appeared in, however tall the content gets', () => {
    setUp();
    showLoader();
    const tall = document.createElement('div');
    tall.style.height = '4000px';
    findContent()?.append(tall);
    finishLoading();

    const loader = findLoader();
    expect(loader?.classList).toContain('top-0');
    expect(loader?.classList).toContain('h-80');
    expect(loader?.classList).toContain('inset-x-0');
    expect(loader?.classList).not.toContain('inset-0');
    expect(loader?.classList).not.toContain('bottom-0');
    expect(element.querySelector('ht-preloader')?.classList).toContain('min-h-80');
  });

  it('F-10 AC-2: with reduced motion the halves do not pulse and nothing fades', () => {
    setUp();
    showLoader();

    const halves = [...(findStatus()?.querySelectorAll('span.absolute') ?? [])];
    expect(
      halves.slice(0, 2).map(half => half.classList.contains('motion-reduce:animate-none'))
    ).toEqual([true, true]);
    expect(findLoader()?.classList).toContain('motion-reduce:animate-none');
    expect(findLoader()?.classList).toContain('motion-reduce:transition-none');
    expect(findContent()?.classList).toContain('motion-reduce:transition-none');
  });

  it('F-10 AC-2: with reduced motion it is still shown and announced, then gives way to the content', () => {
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
