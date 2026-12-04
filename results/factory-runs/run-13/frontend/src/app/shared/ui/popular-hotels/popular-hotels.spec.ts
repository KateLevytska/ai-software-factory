import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PopularHotels } from './popular-hotels';

describe('PopularHotels', () => {
  let fixture: ComponentFixture<PopularHotels>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PopularHotels],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(PopularHotels);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('heading', 'Популярні');
    fixture.componentRef.setInput('linkText', 'Усі');
    fixture.componentRef.setInput('link', ['/', 'hotels']);
    await fixture.whenStable();
  });

  it('F-20 AC-1: is a section named by its heading, with the link to the whole list', () => {
    const section = element.querySelector('section') as HTMLElement;
    expect(section.getAttribute('aria-label')).toBe('Популярні');
    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Популярні');
    const anchor = element.querySelector('a') as HTMLAnchorElement;
    expect(anchor.textContent?.trim()).toBe('Усі');
    expect(anchor.getAttribute('href')).toBe('/hotels');
  });

  it('F-20 AC-1: keeps the host without a box, so the section is the root', () => {
    expect(element.classList.contains('contents')).toBe(true);
    expect(element.children).toHaveLength(1);
  });
});
