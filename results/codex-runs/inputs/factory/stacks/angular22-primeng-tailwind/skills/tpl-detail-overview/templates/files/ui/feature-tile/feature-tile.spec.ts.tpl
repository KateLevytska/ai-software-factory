import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FeatureTile } from './feature-tile';

@Component({
  imports: [FeatureTile],
  template: `<div role="list">
    <__prefix__-feature-tile label="Wi-Fi"><svg aria-hidden="true"></svg></__prefix__-feature-tile>
  </div>`,
})
class Host {}

describe('FeatureTile', () => {
  it('shows the icon and the words of a feature as an item of a list', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const tile: HTMLElement = fixture.nativeElement.querySelector('[role="listitem"]');
    expect(tile.querySelector('svg')).not.toBeNull();
    expect(tile.textContent?.trim()).toBe('Wi-Fi');
  });
});
