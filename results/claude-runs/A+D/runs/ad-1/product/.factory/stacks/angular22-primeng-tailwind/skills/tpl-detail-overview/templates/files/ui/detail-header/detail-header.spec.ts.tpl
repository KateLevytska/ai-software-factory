import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DetailHeader } from './detail-header';

describe('DetailHeader', () => {
  let fixture: ComponentFixture<DetailHeader>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetailHeader],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(DetailHeader);
    fixture.componentRef.setInput('crumbs', [
      { label: 'Головна', link: '/' },
      { label: 'Forest Lodge' },
    ]);
    fixture.componentRef.setInput('heading', 'Forest Lodge');
    fixture.componentRef.setInput('stars', 4);
    fixture.componentRef.setInput('starsLabel', '4 зірки');
    fixture.componentRef.setInput('place', 'Яремче, Україна');
    fixture.componentRef.setInput('texts', { crumbsLabel: 'Навігаційний ланцюжок' });
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('links the steps before the current page, which it marks', () => {
    expect(element.querySelector('nav a')?.getAttribute('href')).toBe('/');
    expect(element.querySelector('[aria-current="page"]')?.textContent).toBe('Forest Lodge');
  });

  it('says the stars in words next to the name', () => {
    expect(element.querySelectorAll('h1 svg')).toHaveLength(4);
    expect(element.querySelector('h1 .sr-only')?.textContent).toBe('4 зірки');
  });

  it('shows no stars for an item without them', async () => {
    fixture.componentRef.setInput('stars', null);
    await fixture.whenStable();
    expect(element.querySelector('h1 svg')).toBeNull();
  });
});
