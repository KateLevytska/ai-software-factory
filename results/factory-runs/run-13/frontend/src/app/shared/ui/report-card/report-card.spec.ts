import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReportCardVariant } from '@shared/models/report-card-variant.enum';
import { ReportCard } from './report-card';
import { REPORT_CARD_TEXT } from './report-card.constants';

@Component({
  imports: [ReportCard],
  template: `
    <ht-report-card [variant]="variant">
      <span slot="title">Звіт про готелі</span>
      <span slot="period">Усі готелі</span>
      <button slot="action" type="button">Завантажити</button>
      <p id="body">Тіло</p>
    </ht-report-card>
  `,
})
class Host {
  variant = ReportCardVariant.Default;
}

describe('ReportCard', () => {
  async function render(variant: ReportCardVariant): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.variant = variant;
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('F-37 AC-1: shows the title as an h2, the period, the action and the report', async () => {
    const element = await render(ReportCardVariant.Default);
    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Звіт про готелі');
    expect(element.querySelector('p.text-text-secondary')?.textContent?.trim()).toBe('Усі готелі');
    expect(element.querySelector('button')?.textContent?.trim()).toBe('Завантажити');
    expect(element.querySelector('#body')).not.toBeNull();
    expect(element.querySelector('[role="status"]')).toBeNull();
  });

  it('F-37 AC-3: the empty variant says there is no data instead of the report @BKG-RPT-001', async () => {
    const element = await render(ReportCardVariant.Empty);
    expect(element.querySelector('[role="status"] h3')?.textContent?.trim()).toBe(
      REPORT_CARD_TEXT.noData
    );
    expect(element.querySelector('[role="status"] #body')?.textContent?.trim()).toBe('Тіло');
  });
});
