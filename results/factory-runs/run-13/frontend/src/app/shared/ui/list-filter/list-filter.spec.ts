import { Component } from '@angular/core';
import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ListFilterVariant } from '@shared/models/list-filter-variant.enum';
import { ListFilter } from './list-filter';

@Component({
  imports: [ListFilter],
  template: `
    <ht-list-filter [variant]="variant">
      <input slot="search" aria-label="search" />
      <select slot="status" aria-label="status"></select>
    </ht-list-filter>
  `,
})
class Host {
  variant = ListFilterVariant.Default;
}

async function render(variant: ListFilterVariant): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.variant = variant;
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('ListFilter', () => {
  it('F-36 AC-1: the default variant lays the search and the status filter in one search form', async () => {
    const root = await render(ListFilterVariant.Default);
    const form = root.querySelector('form[role="search"]');
    expect(form?.querySelector('[aria-label="search"]')).not.toBeNull();
    expect(form?.querySelector('[aria-label="status"]')).not.toBeNull();
    expect(form?.className).toContain('lg:flex-row');
  });

  it('F-36 AC-1: the search variant holds the search alone', async () => {
    const root = await render(ListFilterVariant.Search);
    expect(root.querySelector('[aria-label="search"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="status"]')).toBeNull();
    expect(root.querySelector('form')?.className).toBe('flex flex-col');
  });

  it('F-36 AC-1: pressing Enter in the search sends nothing', async () => {
    const root = await render(ListFilterVariant.Default);
    const event = new Event('submit', { cancelable: true });
    root.querySelector('form')?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
