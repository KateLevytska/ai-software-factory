import { describe, it, expect } from 'vitest';
import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PageVariant } from '@shared/models/page-variant.enum';
import { Page } from './page';

@Component({
  imports: [Page],
  template: `
    <ht-page [variant]="variant()">
      <header slot="header">The header</header>
      <h1>The page</h1>
    </ht-page>
  `,
})
class Host {
  readonly variant = input(PageVariant.Default);
}

async function renderPage(variant: PageVariant): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(Host);
  fixture.componentRef.setInput('variant', variant);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('Page', () => {
  it('F-06 AC-1: the default variant is the template’s frame: the header, the main filling the height with the page, the footer', async () => {
    const element = await renderPage(PageVariant.Default);
    const frame = element.querySelector('ht-page > div') as HTMLElement;
    for (const name of ['flex', 'min-h-dvh', 'flex-col', 'bg-background', 'on-page'])
      expect(frame.classList.contains(name)).toBe(true);
    expect(Array.from(frame.children).map(child => child.tagName)).toEqual([
      'HEADER',
      'MAIN',
      'HT-FOOTER',
    ]);
    const main = frame.querySelector('main') as HTMLElement;
    for (const name of ['flex', 'flex-1', 'flex-col'])
      expect(main.classList.contains(name)).toBe(true);
    expect(main.querySelector('h1')?.textContent).toBe('The page');
  });

  it('F-06 AC-1: the bare variant has only the main: no header and no footer', async () => {
    const element = await renderPage(PageVariant.Bare);
    const frame = element.querySelector('ht-page > div') as HTMLElement;
    expect(Array.from(frame.children).map(child => child.tagName)).toEqual(['MAIN']);
    expect(element.querySelector('footer')).toBeNull();
    expect(element.querySelector('header')).toBeNull();
    expect(element.querySelector('main h1')?.textContent).toBe('The page');
  });

  it('F-06 AC-1: has no box of its own, so its frame is the root', async () => {
    const element = await renderPage(PageVariant.Default);
    expect(element.querySelector('ht-page')?.classList.contains('contents')).toBe(true);
  });
});
