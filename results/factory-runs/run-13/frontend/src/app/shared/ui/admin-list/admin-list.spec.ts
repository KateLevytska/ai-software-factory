import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AdminList } from './admin-list';

@Component({
  imports: [AdminList],
  template: `
    <ht-admin-list>
      <li>One</li>
      <li>Two</li>
    </ht-admin-list>
  `,
})
class Host {}

describe('AdminList', () => {
  it('F-33 AC-1: shows its children as the items of one list', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const items = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ul > li')];

    expect(items.map(item => item.textContent)).toEqual(['One', 'Two']);
  });
});
