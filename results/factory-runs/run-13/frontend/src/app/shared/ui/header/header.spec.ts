import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { Header } from './header';

@Component({
  imports: [Header],
  template: `<ht-header (menuRequested)="requests = requests + 1">
    <a slot="nav" href="/">Головна</a>
    <button slot="actions" type="button">Дія</button>
  </ht-header>`,
})
class Host {
  requests = 0;
}

describe('Header', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-07 AC-1: is the template’s header — sticky on the header surface, the logo, the named menu, the actions, the menu button', () => {
    const header = element.querySelector('header') as HTMLElement;
    for (const name of ['sticky', 'top-0', 'z-40', 'border-b', 'surface-header', 'on-header'])
      expect(header.classList.contains(name)).toBe(true);
    expect(header.querySelector('a[href="/"] img')?.getAttribute('alt')).not.toBe('');
    // The logo does not squeeze in the row on a narrow screen, as the template's link.
    const logoLink = header.querySelector('a[href="/"]') as HTMLElement;
    for (const name of ['inline-flex', 'h-control', 'shrink-0', 'items-center'])
      expect(logoLink.classList.contains(name)).toBe(true);
    expect(element.querySelector('ht-header')?.classList.contains('contents')).toBe(true);

    const nav = header.querySelector('nav') as HTMLElement;
    expect(nav.getAttribute('aria-label')).toBe(MENU_TEXT.mainNav);
    // The items show from the `nav` width, below it they hide behind the menu button.
    expect(nav.classList.contains('hidden')).toBe(true);
    expect(nav.classList.contains('nav:flex')).toBe(true);
    expect(nav.querySelector('a')?.textContent).toBe('Головна');
    expect(header.querySelector('.ml-auto button')?.textContent).toBe('Дія');
  });

  it('F-07 AC-1: the menu button is named, shown only below the `nav` width, and asks for the menu', () => {
    const button = element.querySelector(
      `button[aria-label="${MENU_TEXT.menu}"]`
    ) as HTMLButtonElement;
    expect(button.classList.contains('nav:hidden')).toBe(true);
    expect(button.querySelector('use')?.getAttribute('href')).toBe('/brand/icons/bars.svg#icon');

    button.click();
    button.click();

    expect(fixture.componentInstance.requests).toBe(2);
  });
});
