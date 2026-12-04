import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RecordCard } from './record-card';

@Component({
  imports: [RecordCard],
  template: `<__prefix__-record-card heading="12–15 грудня · 3 ночі">
    <span cardState>Не підтверджено</span>
    <p>Стандарт 101 · 2 гості</p>
    <button cardActions type="button">Підтвердити</button>
  </__prefix__-record-card>`,
})
class Host {}

describe('RecordCard', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('shows the state on its own line above the heading', () => {
    expect(element.querySelector('h3')?.textContent).toBe('12–15 грудня · 3 ночі');
    expect(element.querySelector('[cardState] + h3')?.textContent).toBe('12–15 грудня · 3 ночі');
  });

  it('puts the facts before the actions', () => {
    const article = element.querySelector('article');
    expect(article?.textContent).toContain('Стандарт 101 · 2 гості');
    expect(article?.lastElementChild?.textContent?.trim()).toBe('Підтвердити');
  });
});
