import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { ReportCardVariant } from '@shared/models/report-card-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { REPORT_CARD_TEXT } from './report-card.constants';

/**
 * A report on glass (`ht-report-card`): the title (slot `title`), the hotel scope and the period
 * (slot `period`), the download (slot `action`) and the report itself (the content). The `empty`
 * variant says «Немає даних» in the table's place; its content is then the words under it.
 */
@Component({
  selector: 'ht-report-card',
  imports: [Icon, NgTemplateOutlet],
  templateUrl: './report-card.html',
  host: { class: 'contents' },
})
export class ReportCard {
  readonly variant = input(ReportCardVariant.Default);

  protected readonly text = REPORT_CARD_TEXT;
  protected readonly variants = ReportCardVariant;
}
