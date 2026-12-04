import { describe, it, expect, beforeEach } from 'vitest';
import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ScoreVariant } from '@shared/models/score-variant.enum';
import { Score } from './score';

@Component({
  imports: [Score],
  template: `
    <ht-score [variant]="variant()">
      <span slot="value">4,6</span>
      <span slot="word">Чудово</span>
      <span slot="count">128 відгуків</span>
    </ht-score>
  `,
})
class Host {
  readonly variant = input(ScoreVariant.Default);
}

describe('Score', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
  });

  it('F-08 AC-1: shows the number in its filled box, its word and the number of reviews after a dot', async () => {
    await fixture.whenStable();
    const spans = [...element.querySelectorAll('p > span')];
    expect(spans.map(span => span.textContent?.trim())).toEqual([
      '4,6',
      'Чудово',
      '· 128 відгуків',
    ]);
    for (const name of ['bg-primary', 'rounded-control', 'text-text-inverse', 'h-6', 'min-w-9'])
      expect(spans[0].classList.contains(name)).toBe(true);
    expect(element.querySelector('ht-icon')).toBeNull();
  });

  it('F-08 AC-1: the compact variant is a star and the number only', async () => {
    fixture.componentRef.setInput('variant', ScoreVariant.Compact);
    await fixture.whenStable();
    const paragraph = element.querySelector('p') as HTMLElement;
    expect(paragraph.querySelector('ht-icon')?.getAttribute('name')).toBe('star-fill');
    expect(paragraph.textContent?.trim()).toBe('4,6');
    expect(paragraph.classList.contains('font-semibold')).toBe(true);
    expect(element.textContent).not.toContain('Чудово');
    expect(element.textContent).not.toContain('128');
  });
});
