import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TabTone } from '@shared/models/tab-tone.enum';
import { SegmentTabs } from './segment-tabs';

const TABS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'cancelled', label: 'Cancelled' },
];

describe('SegmentTabs', () => {
  let fixture: ComponentFixture<SegmentTabs>;
  let tabs: HTMLButtonElement[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SegmentTabs] }).compileComponents();
    fixture = TestBed.createComponent(SegmentTabs);
    fixture.componentRef.setInput('tabs', TABS);
    fixture.componentRef.setInput('selected', 'upcoming');
    fixture.componentRef.setInput('label', 'My bookings');
    await fixture.whenStable();
    tabs = Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]'));
  });

  it('marks the selected tab for the eye and for screen readers', () => {
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    // Angular orders bound classes after the static ones: compare the classes, not the string.
    expect([...(tabs[0]?.classList ?? [])]).toEqual(
      expect.arrayContaining(TabTone.Selected.split(' '))
    );
    expect(tabs[1]?.getAttribute('tabindex')).toBe('-1');
  });

  it('reads the scrim’s colours on a photo page and the page’s own on a plain one', async () => {
    const list: HTMLElement = fixture.nativeElement.querySelector('[role="tablist"]');
    expect(list.classList).toContain('md:on-scrim');
    fixture.componentRef.setInput('onPhoto', false);
    await fixture.whenStable();
    expect(list.classList).not.toContain('md:on-scrim');
  });

  it('selects a tab on a click', async () => {
    tabs[2]?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.selected()).toBe('cancelled');
  });

  it('moves with the arrow keys, wrapping around', async () => {
    tabs[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(fixture.componentInstance.selected()).toBe('cancelled');
    expect(document.activeElement).toBe(tabs[2]);
  });
});
