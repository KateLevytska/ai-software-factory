import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ScoreCard } from './score-card';
import { ScoreCardTexts } from '../../models/score-card-texts.model';

const TEXTS: ScoreCardTexts = {
  verdict: score => (score >= 4.5 ? 'Чудово' : 'Добре'),
  outOf: 'з 5',
  mapLabel: 'Готель на мапі',
};

@Component({
  imports: [ScoreCard],
  template: `<__prefix__-score-card [score]="score()" [texts]="texts" [place]="place">
    <a cardFooter href="https://www.google.com/maps?q=48.45,24.55">Переглянути на мапі</a>
  </__prefix__-score-card>`,
})
class Host {
  readonly score = signal<number | null>(4.6);
  readonly texts = TEXTS;
  readonly place = { latitude: 48.45, longitude: 24.55 };
}

describe('ScoreCard', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('shows the score of 5 with one decimal and its words', () => {
    expect(element.textContent).toContain('4.6');
    expect(element.querySelector('.sr-only')?.textContent).toBe('з 5');
    expect(element.textContent).toContain('Чудово');
  });

  it('shows only the links while there is no score', async () => {
    fixture.componentInstance.score.set(null);
    await fixture.whenStable();
    expect(element.textContent).not.toContain('Чудово');
    expect(element.querySelector('a')?.textContent).toBe('Переглянути на мапі');
  });

  it("embeds the item's map with its name", () => {
    const map = element.querySelector('iframe');
    expect(map?.getAttribute('title')).toBe('Готель на мапі');
    expect(map?.getAttribute('src')).toContain('48.45%2C24.55');
  });
});
