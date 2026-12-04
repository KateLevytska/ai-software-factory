import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SearchPanel } from './search-panel';

@Component({
  imports: [SearchPanel],
  template: `<form (submit)="search($event)">
    <__prefix__-search-panel>
      <input aria-label="Місто або назва готелю" />
      <button searchAction type="submit">Знайти готелі</button>
    </__prefix__-search-panel>
  </form>`,
})
class Host {
  readonly searches = signal(0);

  search(event: Event): void {
    event.preventDefault();
    this.searches.update(count => count + 1);
  }
}

describe('SearchPanel', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('puts the search button after the fields', () => {
    const panel = element.querySelector('__prefix__-search-panel');
    expect(panel?.lastElementChild?.textContent).toBe('Знайти готелі');
  });

  it('keeps the form submit', () => {
    element.querySelector('button')?.click();
    expect(fixture.componentInstance.searches()).toBe(1);
  });
});
