import { Component } from '@angular/core';

/**
 * The layout of a search form on a photo page (pattern resource-details): a 70 % opaque card whose
 * fields (projected content) share one row from lg with the search button (projected
 * `filterAction`) at its end; one column on phones and tablets. It lies inside the page's form,
 * which keeps its semantics and its submit. The row aligns the fields' tops, so a hint or an error
 * under one field never moves the others; the button sits past the label line, level with the
 * frames (DEF-DS-01). An open calendar of a field lies over the sections after the card (DEF-DS-05).
 */
@Component({
  selector: '__prefix__-filter-bar',
  templateUrl: './filter-bar.html',
  host: {
    class:
      'panel-host on-glass flex flex-col gap-4 rounded-card bg-canvas/70 p-4 text-text shadow-lg backdrop-blur-sm lg:flex-row lg:items-start',
  },
})
export class FilterBar {}
