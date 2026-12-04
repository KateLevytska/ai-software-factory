import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FilterBar } from './filter-bar';

@Component({
  imports: [FilterBar],
  template: `<form (submit)="search($event)">
    <__prefix__-filter-bar>
      <label>Заїзд <input name="checkIn" /></label>
      <button filterAction type="submit">Знайти номери</button>
    </__prefix__-filter-bar>
  </form>`,
})
class Host {
  readonly searches = signal(0);

  search(event: Event): void {
    event.preventDefault();
    this.searches.update(count => count + 1);
  }
}

describe('FilterBar', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('lays out the fields and puts the search button after them', () => {
    const bar = element.querySelector('__prefix__-filter-bar');
    expect(bar?.querySelector('input')).not.toBeNull();
    expect(bar?.lastElementChild?.textContent?.trim()).toBe('Знайти номери');
  });

  it('aligns the fields by their tops, so an error under one moves none', () => {
    const bar = element.querySelector('__prefix__-filter-bar');
    expect(bar?.className).toContain('lg:items-start');
    expect(bar?.firstElementChild?.className).toContain('lg:items-start');
    expect(bar?.innerHTML).not.toContain('items-end');
  });

  it('keeps the form submit', () => {
    element.querySelector('button')?.click();
    expect(fixture.componentInstance.searches()).toBe(1);
  });
});
