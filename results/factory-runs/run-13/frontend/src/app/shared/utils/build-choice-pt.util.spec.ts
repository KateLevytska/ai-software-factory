import { describe, it, expect } from 'vitest';
import { CHOICE_FIELD_PARTS } from '@shared/ui/base-choice-field/base-choice-field.constants';
import { buildChoicePt, ChoiceLook } from './build-choice-pt.util';

const LOOK: ChoiceLook = {
  multiple: false,
  searchable: false,
  empty: true,
  open: false,
  hasIcons: false,
  grouped: true,
  describedBy: 'ht-field-1-hint',
  invalid: false,
};

describe('buildChoicePt', () => {
  it('F-04 AC-1: the empty search line is a disabled option in secondary text, not a group heading', () => {
    const line = buildChoicePt({ ...LOOK, searchable: true })['emptyMessage'];
    expect(line).toEqual({
      class: CHOICE_FIELD_PARTS.emptyMessage,
      role: 'option',
      'aria-disabled': 'true',
    });
    expect(line?.['class']).not.toBe(CHOICE_FIELD_PARTS.optionGroup);
  });

  it('F-04 AC-1: gives the closed and the open frame their own classes', () => {
    expect(buildChoicePt(LOOK)['root']?.['class']).toBe(CHOICE_FIELD_PARTS.control.closed);
    expect(buildChoicePt({ ...LOOK, open: true })['root']?.['class']).toBe(
      CHOICE_FIELD_PARTS.control.open
    );
  });

  it('F-04 AC-1: the label is secondary while nothing is chosen, linked to what explains the field', () => {
    const empty = buildChoicePt(LOOK)['label'];
    expect(empty?.['class']).toBe(CHOICE_FIELD_PARTS.label.empty);
    expect(empty?.['aria-describedby']).toBe('ht-field-1-hint');
    expect(buildChoicePt({ ...LOOK, empty: false })['label']?.['class']).toBe(
      CHOICE_FIELD_PARTS.label.filled
    );
    expect(buildChoicePt({ ...LOOK, invalid: true })['label']?.['aria-invalid']).toBe('true');
  });

  it('F-04 AC-1: a search lays the panel and its list out as the search template does', () => {
    const search = buildChoicePt({ ...LOOK, searchable: true });
    expect(search['overlay']?.['class']).toBe(CHOICE_FIELD_PARTS.overlay.search);
    expect(search['listContainer']?.['class']).toBe(CHOICE_FIELD_PARTS.listContainer.search);
    expect(buildChoicePt(LOOK)['overlay']?.['class']).toBe(CHOICE_FIELD_PARTS.overlay.plain);
    const plainSearch = buildChoicePt({ ...LOOK, searchable: true, grouped: false });
    expect(plainSearch['listContainer']?.['class']).toBe(
      CHOICE_FIELD_PARTS.listContainer.searchPlain
    );
  });

  it('F-04 AC-1: an option is chosen by its aria-selected, with a gap when it has an icon, and a multiselect row has no fill', () => {
    expect(buildChoicePt(LOOK)['option']?.['class']).toBe(CHOICE_FIELD_PARTS.option.single);
    expect(buildChoicePt({ ...LOOK, hasIcons: true })['option']?.['class']).toBe(
      CHOICE_FIELD_PARTS.option.singleWithIcon
    );
    const multiple = buildChoicePt({ ...LOOK, multiple: true });
    expect(multiple['option']?.['class']).toBe(CHOICE_FIELD_PARTS.option.multiple);
    expect(multiple['hiddenInput']?.['aria-describedby']).toBe('ht-field-1-hint');
    expect(multiple['label']?.['aria-describedby']).toBeUndefined();
    expect(
      buildChoicePt({ ...LOOK, multiple: true, invalid: true })['hiddenInput']?.['aria-invalid']
    ).toBe('true');
    expect(buildChoicePt(LOOK)['hiddenInput']).toEqual({});
  });
});
