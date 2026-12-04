import { CHOICE_FIELD_PARTS as PARTS } from '@shared/ui/base-choice-field/base-choice-field.constants';

/** What decides the classes and attributes of the parts of a choice field. */
export interface ChoiceLook {
  readonly multiple: boolean;
  readonly searchable: boolean;
  readonly empty: boolean;
  readonly open: boolean;
  readonly hasIcons: boolean;
  /** The options are listed under headings. */
  readonly grouped: boolean;
  /** The id of what explains the field (its error, else its hint). */
  readonly describedBy: string | null;
  readonly invalid: boolean;
}

/** The pass-through of a library part: its classes and attributes. */
export type ChoicePart = Record<string, string | null | Record<string, string>>;

function chooseOptionClass(look: ChoiceLook): string {
  if (look.multiple) return PARTS.option.multiple;
  return look.hasIcons ? PARTS.option.singleWithIcon : PARTS.option.single;
}

/** The `pt` of PrimeNG's select and multiselect: every part gets the classes of the template's element of the same `data-pt`. */
export function buildChoicePt(look: ChoiceLook): Record<string, ChoicePart> {
  const kind = look.searchable ? 'search' : 'plain';
  const listKind = look.searchable && !look.grouped ? 'searchPlain' : kind;
  const explaining = {
    'aria-describedby': look.describedBy,
    'aria-invalid': look.invalid ? 'true' : null,
  };
  return {
    root: { class: look.open ? PARTS.control.open : PARTS.control.closed },
    labelContainer: { class: PARTS.labelContainer },
    // What a screen reader hears sits on the library's combobox: a select's label, a multiselect's hidden input.
    label: {
      class: look.empty ? PARTS.label.empty : PARTS.label.filled,
      ...(look.multiple ? {} : explaining),
    },
    hiddenInput: look.multiple ? explaining : {},
    dropdown: { class: PARTS.dropdown },
    overlay: { class: PARTS.overlay[kind] },
    header: { class: PARTS.header },
    pcFilterContainer: { root: { class: PARTS.filterContainer } },
    pcFilter: { root: { class: PARTS.filter } },
    pcFilterIconContainer: { root: { class: PARTS.filterIconContainer } },
    listContainer: { class: PARTS.listContainer[listKind] },
    list: { class: PARTS.list },
    optionGroup: { class: PARTS.optionGroup },
    option: { class: chooseOptionClass(look) },
    pcOptionCheckbox: { root: { class: PARTS.optionCheckbox } },
    // The template's line is an option that cannot be chosen; the library draws it as a presentation row.
    emptyMessage: { class: PARTS.emptyMessage, role: 'option', 'aria-disabled': 'true' },
  };
}
