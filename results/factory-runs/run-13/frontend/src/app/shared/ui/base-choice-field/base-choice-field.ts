import { DOCUMENT } from '@angular/common';
import {
  Directive,
  ElementRef,
  Signal,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { SelectOption } from '@shared/models/select-option.model';
import { buildChoicePt } from '@shared/utils/build-choice-pt.util';
import { groupSelectOptions } from '@shared/utils/group-select-options.util';
import { BaseFieldControl } from '../base-field-control/base-field-control';
import {
  CHOICE_FIELD_PARTS,
  CHOICE_FIELD_TEXT,
  IN_FLOW_OVERLAY,
  LIST_SCROLL_HEIGHT,
} from './base-choice-field.constants';

/**
 * What a choice from a closed list shares (DEF-FORM-01): the options — flat or under headings, each
 * with an optional icon —, an optional search for a long list, and the pass-through that gives every
 * part of the PrimeNG select or multiselect the classes of its template. The value is chosen from
 * the list, never typed; a select and a multiselect extend it and add the library's component.
 */
@Directive()
export abstract class BaseChoiceField<T> extends BaseFieldControl<T> {
  readonly options = input.required<readonly SelectOption[]>();
  /** A long list is searched: a field on top narrows the options by what is typed. */
  readonly filter = input(false);
  /** The accessible name of the search field; «Пошук» when none is given. */
  readonly searchLabel = input<string>();
  /** The list is open when the field appears: the open state of the design system's gallery. */
  readonly startOpen = input(false);

  protected abstract readonly multiple: boolean;
  protected abstract readonly isEmpty: Signal<boolean>;
  /** The library's component, which opens its own panel. */
  protected abstract readonly library: Signal<{ show(): void } | undefined>;

  protected readonly text = CHOICE_FIELD_TEXT;
  protected readonly parts = CHOICE_FIELD_PARTS;
  protected readonly open = signal(false);
  protected readonly hasGroups = computed(() => this.options().some(option => option.group));
  /** The library lists headings with their items, or the options themselves. */
  protected readonly items = computed(() =>
    this.hasGroups() ? groupSelectOptions(this.options()) : [...this.options()]
  );
  protected readonly listHeight = LIST_SCROLL_HEIGHT;
  /** Where an open-at-start list lies: in the field's own frame, under it, so it never flips over what is above. */
  private readonly panelHost = viewChild<ElementRef<HTMLElement>>('panelHost');
  protected readonly appendTarget = computed(() =>
    this.startOpen() ? this.panelHost() : undefined
  );
  protected readonly overlayOptions = computed(() =>
    this.startOpen() ? IN_FLOW_OVERLAY : undefined
  );
  protected readonly pt = computed(() =>
    buildChoicePt({
      multiple: this.multiple,
      searchable: this.filter(),
      empty: this.isEmpty(),
      open: this.open(),
      hasIcons: this.options().some(option => option.icon),
      grouped: this.hasGroups(),
      describedBy: this.describedBy(),
      invalid: this.isInvalid(),
    })
  );

  private readonly document = inject(DOCUMENT);
  /**
   * Where the window stood when a list drawn open at load was about to show. The library scrolls the
   * chosen option of a list into view as the list enters — every scrollable ancestor, the window
   * included — and a list that lies far down the page (the gallery's) would carry the whole page to
   * it a moment after it loads; the window is put back once the list has shown.
   */
  private windowAtStart: { readonly left: number; readonly top: number } | null = null;

  private readonly openAtStart = afterNextRender(() => {
    if (!this.startOpen()) return;
    const view = this.document.defaultView;
    this.windowAtStart = view ? { left: view.scrollX, top: view.scrollY } : null;
    this.library()?.show();
  });

  /** Leaving the field with the keyboard touches it, as every field does (DEF-FLD-10). */
  protected onBlur(): void {
    this.touch.emit();
  }

  protected onShow(): void {
    this.open.set(true);
    this.putWindowBack();
  }

  protected onHide(): void {
    this.open.set(false);
    this.touch.emit();
  }

  private putWindowBack(): void {
    const view = this.document.defaultView;
    const start = this.windowAtStart;
    this.windowAtStart = null;
    if (!view || !start) return;
    if (view.scrollX === start.left && view.scrollY === start.top) return;
    view.scrollTo({ left: start.left, top: start.top, behavior: 'instant' });
  }
}
