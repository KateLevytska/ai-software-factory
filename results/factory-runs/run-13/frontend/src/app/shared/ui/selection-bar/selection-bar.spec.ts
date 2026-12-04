import { Component, signal } from '@angular/core';
import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { SelectionBar } from './selection-bar';

@Component({
  imports: [SelectionBar],
  template: `
    <ht-selection-bar [selectedCount]="selected()" [totalCount]="12"
      ><button type="button">Дія</button></ht-selection-bar
    >
  `,
})
class Host {
  readonly selected = signal(2);
}

describe('SelectionBar', () => {
  it('F-36 AC-3: says how many of how many are chosen, as a status, and holds the actions', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('Вибрано 2 з 12');
    expect(root.querySelector('button')?.textContent).toBe('Дія');

    fixture.componentInstance.selected.set(5);
    await fixture.whenStable();
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('Вибрано 5 з 12');
  });
});
