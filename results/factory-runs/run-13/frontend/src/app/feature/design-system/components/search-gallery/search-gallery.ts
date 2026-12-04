import { Component, signal } from '@angular/core';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { SearchPanelVariant } from '@shared/models/search-panel-variant.enum';
import { Button } from '@shared/ui/button/button';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { FilterBar } from '@shared/ui/filter-bar/filter-bar';
import { Icon } from '@shared/ui/icon/icon';
import { MultiselectField } from '@shared/ui/multiselect-field/multiselect-field';
import { SearchPanel } from '@shared/ui/search-panel/search-panel';
import { SelectField } from '@shared/ui/select-field/select-field';
import { StepperField } from '@shared/ui/stepper-field/stepper-field';
import {
  FILTER_BAR_STATES,
  FILTER_SAMPLE_TEXT,
  SEARCH_PANEL_STATES,
  SEARCH_SAMPLES,
} from '../../models/search-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the search: `ht-search-panel` in its hotels' variant as it is, with an error at the
 * dates and with «Знайти» busy, and in its rooms variant; `ht-filter-bar` closed and open, holding
 * the fields a screen puts in it.
 */
@Component({
  selector: 'ht-search-gallery',
  imports: [
    Button,
    DateRangeField,
    FilterBar,
    GalleryCell,
    GallerySection,
    Icon,
    MultiselectField,
    SearchPanel,
    SelectField,
    StepperField,
  ],
  templateUrl: './search-gallery.html',
  host: { class: 'contents' },
})
export class SearchGallery {
  protected readonly samples = SEARCH_SAMPLES;
  protected readonly filterText = FILTER_SAMPLE_TEXT;
  protected readonly panelStates = SEARCH_PANEL_STATES;
  protected readonly filterBars = FILTER_BAR_STATES.map(state => ({
    ...state,
    shown: signal<boolean>(state.open),
  }));
  protected readonly roomsVariant = SearchPanelVariant.Rooms;
  protected readonly submit = ButtonType.Submit;
  protected readonly textVariant = ButtonVariant.Text;
}
