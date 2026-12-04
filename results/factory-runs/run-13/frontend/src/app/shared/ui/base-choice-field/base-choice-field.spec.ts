import { describe, it, expect } from 'vitest';
import { Component, computed, model, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BaseChoiceField } from './base-choice-field';
import { CHOICE_FIELD_PARTS } from './base-choice-field.constants';

@Component({ selector: 'ht-probe-select', template: '' })
class ProbeSelect extends BaseChoiceField<string | null> {
  readonly value = model<string | null>(null);
  readonly shown: string[] = [];
  protected readonly multiple = false;
  protected readonly isEmpty = computed(() => this.value() === null);
  protected readonly library = signal({ show: () => this.shown.push('show') });
  readonly shownItems = this.items;
  readonly shownGroups = this.hasGroups;
  readonly shownPt = this.pt;
  readonly shownOpen = this.open;
  hide(): void {
    this.onShow();
    this.onHide();
  }
  setBlurred(): void {
    this.onBlur();
  }
}

function createProbe(options: unknown[], inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(ProbeSelect);
  fixture.componentRef.setInput('label', 'Категорія');
  fixture.componentRef.setInput('options', options);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  return { fixture, probe: fixture.componentInstance };
}

describe('BaseChoiceField', () => {
  it('F-04 AC-1: lists a flat list as it is and a list with headings under them', () => {
    const { probe: flat } = createProbe([{ value: 'a', label: 'A' }]);
    expect(flat.shownGroups()).toBe(false);
    expect(flat.shownItems()).toEqual([{ value: 'a', label: 'A' }]);
    const { probe: grouped } = createProbe([{ value: 'a', label: 'A', group: 'Міста' }]);
    expect(grouped.shownGroups()).toBe(true);
    expect(grouped.shownItems()).toEqual([
      { label: 'Міста', items: [{ value: 'a', label: 'A', group: 'Міста' }] },
    ]);
  });

  it('F-04 AC-1: the classes follow the state: open, search, nothing chosen', () => {
    const { probe } = createProbe([{ value: 'a', label: 'A', icon: 'check' }], { filter: true });
    expect(probe.shownPt()['root']?.['class']).toBe(CHOICE_FIELD_PARTS.control.closed);
    expect(probe.shownPt()['overlay']?.['class']).toBe(CHOICE_FIELD_PARTS.overlay.search);
    expect(probe.shownPt()['label']?.['class']).toBe(CHOICE_FIELD_PARTS.label.empty);
    expect(probe.shownPt()['option']?.['class']).toBe(CHOICE_FIELD_PARTS.option.singleWithIcon);
    probe.value.set('a');
    expect(probe.shownPt()['label']?.['class']).toBe(CHOICE_FIELD_PARTS.label.filled);
  });

  it('F-04 AC-1: opens on show and, on hide, closes and tells the form the field was touched', () => {
    const { probe } = createProbe([]);
    let touched = 0;
    probe.touch.subscribe(() => touched++);
    probe.hide();
    expect(probe.shownOpen()).toBe(false);
    expect(touched).toBe(1);
  });

  it('F-04 AC-1: leaving the field touches it, even when its list was never opened', () => {
    const { probe } = createProbe([]);
    let touched = 0;
    probe.touch.subscribe(() => touched++);
    probe.setBlurred();
    expect(touched).toBe(1);
  });

  it('F-04 AC-1: opens its list at the start only when asked to (the gallery’s open state)', async () => {
    const { fixture, probe } = createProbe([], { startOpen: true });
    await fixture.whenStable();
    expect(probe.shown).toEqual(['show']);
    const { fixture: other, probe: closed } = createProbe([]);
    await other.whenStable();
    expect(closed.shown).toEqual([]);
  });
});
