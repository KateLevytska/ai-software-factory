import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NOT_FOUND_TEXT } from './models/not-found.constants';
import { NotFoundPage } from './not-found-page';

@Component({ template: '' })
class Blank {}

describe('NotFoundPage', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [NotFoundPage],
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'gone', component: NotFoundPage },
        ]),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(NotFoundPage);
    await fixture.whenStable();
    return fixture;
  }

  it('F-01 AC-3: says the page was not found, under the one h1 of the page', async () => {
    const fixture = await render();
    const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent?.trim()).toBe(NOT_FOUND_TEXT.title);
  });

  it('F-01 AC-3: links to / and the link leads there from the unknown address', async () => {
    const fixture = await render();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/gone');
    const link = (fixture.nativeElement as HTMLElement).querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/');
    expect(link.textContent?.trim()).toBe(NOT_FOUND_TEXT.home);
    link.click();
    await fixture.whenStable();
    expect(router.url).toBe('/');
  });

  it('F-01 AC-4: the text is in the language of the product (Ukrainian)', async () => {
    const fixture = await render();
    expect((fixture.nativeElement as HTMLElement).textContent).toMatch(/[іїєґа-я]/i);
    expect((fixture.nativeElement as HTMLElement).textContent).not.toMatch(/not found/i);
  });
});
