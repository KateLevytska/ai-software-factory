import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PageIntro } from './page-intro';

describe('PageIntro', () => {
  it('shows the heading as the page h1 with its lead', async () => {
    const fixture = TestBed.createComponent(PageIntro);
    fixture.componentRef.setInput('heading', 'Усі готелі');
    fixture.componentRef.setInput('lead', 'Знайдіть місце для відпочинку');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('h1')?.textContent).toBe('Усі готелі');
    expect(element.querySelector('p')?.textContent).toBe('Знайдіть місце для відпочинку');
  });
});
