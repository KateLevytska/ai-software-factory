import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { FormField, form, submit, validate } from '@angular/forms/signals';
import { MessageService } from 'primeng/api';
import { DatePicker } from 'primeng/datepicker';
import { toProblem } from '../../core/api/api-error';
import { AdminApi, type ReportKind } from '../../core/api/admin.api';
import { formatDate, money, toIsoDate } from '../../core/format/format';
import { FieldError } from '../../shared/field-error';
import { AdminHeader } from './admin-header';

function monthPeriod(now = new Date()): Date[] {
  return [new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 0)];
}

/** Reports for a period, per hotel and per receptionist; the server builds the CSV file. */
@Component({
  selector: 'ht-reports-page',
  imports: [AdminHeader, DatePicker, FormField, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-admin-header heading="Звіти" />
    <div class="yc-container py-8">
      <form class="flex flex-wrap items-start gap-2" novalidate (submit)="build($event)" data-testid="report-form">
        <div class="w-full sm:w-80">
          <p-datepicker
            [formField]="form.period"
            selectionMode="range"
            [readonlyInput]="true"
            dateFormat="d M yy"
            placeholder="Період звіту"
            ariaLabel="Період звіту"
            inputId="report-period"
            [showIcon]="true"
            iconDisplay="input"
            appendTo="body"
            [fluid]="true"
            inputStyleClass="yc-input"
          />
          <ht-field-error [field]="form.period" errorId="report-period-error" />
        </div>
        <button type="submit" class="yc-btn">Побудувати</button>
      </form>
      <p class="text-muted mt-2 text-xs">
        Ночі й дохід належать періоду проживання: до звіту потрапляють ночі підтверджених бронювань, що припадають на період, і їхня частка
        ціни. Дії працівників рахуються за датою, коли їх виконано.
      </p>

      <div class="border-line mt-8 flex flex-wrap items-center justify-between gap-3 border-b">
        <div class="flex gap-1" role="tablist" aria-label="Вид звіту">
          @for (tab of tabs; track tab.kind) {
            <button
              type="button"
              role="tab"
              class="-mb-px border-b-2 px-4 py-3 text-sm font-semibold"
              [class]="kind() === tab.kind ? 'border-ink' : 'text-muted border-transparent'"
              [attr.aria-selected]="kind() === tab.kind"
              (click)="kind.set(tab.kind)"
            >
              {{ tab.label }}
            </button>
          }
        </div>
        <button type="button" class="yc-btn-outline yc-btn-sm mb-2" (click)="download()" [disabled]="!period()" data-testid="download-csv">
          Завантажити CSV
        </button>
      </div>
      @if (period(); as p) {
        <p class="text-muted mt-4 text-sm">Період: {{ date(p.from) }} – {{ date(p.to) }}</p>
      }
      @if (report.error()) {
        <p class="border-danger text-danger mt-4 border p-4 text-sm" role="alert">Не вдалося побудувати звіт.</p>
      }

      <div class="border-line mt-4 overflow-x-auto border" [class.opacity-60]="report.isLoading()">
        @if (kind() === 'hotels') {
          <table class="w-full text-left text-sm" data-testid="hotel-report">
            <thead class="bg-mist text-muted text-xs">
              <tr>
                <th class="px-3 py-2 font-semibold">Готель</th>
                <th class="px-3 py-2 text-right font-semibold">Бронювань</th>
                <th class="px-3 py-2 text-right font-semibold">Ночей</th>
                <th class="px-3 py-2 text-right font-semibold">Дохід</th>
                <th class="px-3 py-2 text-right font-semibold">Завантаженість</th>
                <th class="px-3 py-2 text-right font-semibold">Скасовано</th>
                <th class="px-3 py-2 text-right font-semibold">Відхилено</th>
                <th class="px-3 py-2 text-right font-semibold">Оцінка</th>
              </tr>
            </thead>
            <tbody>
              @for (row of report.value()?.hotels ?? []; track row.hotelId) {
                <tr class="border-line border-t">
                  <td class="px-3 py-2">
                    <span class="block font-semibold">{{ row.hotel }}</span><span class="text-muted text-xs">{{ row.city }}</span>
                  </td>
                  <td class="px-3 py-2 text-right">{{ row.bookings }}</td>
                  <td class="px-3 py-2 text-right">{{ row.nights }}</td>
                  <td class="px-3 py-2 text-right font-semibold">{{ money(row.revenue) }}</td>
                  <td class="px-3 py-2 text-right">{{ row.occupancy }}%</td>
                  <td class="px-3 py-2 text-right">{{ row.cancelled }}</td>
                  <td class="px-3 py-2 text-right">{{ row.rejected }}</td>
                  <td class="px-3 py-2 text-right">{{ row.averageStars ?? '—' }}{{ row.reviews ? ' (' + row.reviews + ')' : '' }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="text-muted px-3 py-6 text-center">Виберіть період і побудуйте звіт</td>
                </tr>
              }
            </tbody>
            @if (hotelTotals(); as t) {
              <tfoot class="border-ink border-t-2 font-semibold">
                <tr>
                  <td class="px-3 py-2">Разом</td>
                  <td class="px-3 py-2 text-right">{{ t.bookings }}</td>
                  <td class="px-3 py-2 text-right">{{ t.nights }}</td>
                  <td class="px-3 py-2 text-right">{{ money(t.revenue) }}</td>
                  <td colspan="4"></td>
                </tr>
              </tfoot>
            }
          </table>
        } @else {
          <table class="w-full text-left text-sm" data-testid="receptionist-report">
            <thead class="bg-mist text-muted text-xs">
              <tr>
                <th class="px-3 py-2 font-semibold">Працівник</th>
                <th class="px-3 py-2 font-semibold">Готель</th>
                <th class="px-3 py-2 text-right font-semibold">Створено</th>
                <th class="px-3 py-2 text-right font-semibold">Підтверджено</th>
                <th class="px-3 py-2 text-right font-semibold">Дзвінки</th>
                <th class="px-3 py-2 text-right font-semibold">Відхилено</th>
                <th class="px-3 py-2 text-right font-semibold">Змінено</th>
                <th class="px-3 py-2 text-right font-semibold">Скасовано</th>
                <th class="px-3 py-2 text-right font-semibold">Ночей</th>
                <th class="px-3 py-2 text-right font-semibold">Дохід</th>
              </tr>
            </thead>
            <tbody>
              @for (row of report.value()?.receptionists ?? []; track row.receptionistId) {
                <tr class="border-line border-t">
                  <td class="px-3 py-2">
                    <span class="font-semibold">{{ row.name }}</span><br /><span class="text-muted text-xs">{{ row.email }}</span>
                  </td>
                  <td class="px-3 py-2">{{ row.hotel }}</td>
                  <td class="px-3 py-2 text-right">{{ row.created }}</td>
                  <td class="px-3 py-2 text-right">{{ row.confirmed }}</td>
                  <td class="px-3 py-2 text-right">{{ row.callRequests }}</td>
                  <td class="px-3 py-2 text-right">{{ row.rejected }}</td>
                  <td class="px-3 py-2 text-right">{{ row.changed }}</td>
                  <td class="px-3 py-2 text-right">{{ row.cancelled }}</td>
                  <td class="px-3 py-2 text-right">{{ row.nights }}</td>
                  <td class="px-3 py-2 text-right font-semibold">{{ money(row.revenue) }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="10" class="text-muted px-3 py-6 text-center">Виберіть період і побудуйте звіт</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    </div>
  `,
})
export class ReportsPage {
  private readonly api = inject(AdminApi);
  private readonly messages = inject(MessageService);
  protected readonly tabs: { kind: ReportKind; label: string }[] = [
    { kind: 'hotels', label: 'За готелями' },
    { kind: 'receptionists', label: 'За працівниками' },
  ];
  protected readonly money = money;
  protected readonly date = formatDate;
  protected readonly kind = signal<ReportKind>('hotels');

  private readonly model = signal<{ period: Date[] | null }>({ period: monthPeriod() });
  protected readonly form = form(this.model, (path) => {
    validate(path.period, ({ value }) => {
      const [from, to] = value() ?? [];
      if (!from) return { kind: 'required', message: 'Виберіть період звіту' };
      return to ? undefined : { kind: 'range', message: 'Виберіть кінець періоду: другу дату в календарі' };
    });
  });
  protected readonly period = signal<{ from: string; to: string } | null>(this.toPeriod(monthPeriod()));

  protected readonly report = resource({
    params: () => this.period() ?? undefined,
    loader: async ({ params: { from, to } }) => {
      const [hotels, receptionists] = await Promise.all([this.api.hotelReport(from, to), this.api.receptionistReport(from, to)]);
      return { hotels, receptionists };
    },
  });
  protected readonly hotelTotals = computed(() => {
    const rows = this.report.value()?.hotels;
    if (!rows?.length) return null;
    return rows.reduce(
      (sum, row) => ({ bookings: sum.bookings + row.bookings, nights: sum.nights + row.nights, revenue: sum.revenue + row.revenue }),
      {
        bookings: 0,
        nights: 0,
        revenue: 0,
      },
    );
  });

  private toPeriod(dates: Date[]): { from: string; to: string } {
    return { from: toIsoDate(dates[0]!), to: toIsoDate(dates[1]!) };
  }

  protected async build(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.form, async () => {
      this.period.set(this.toPeriod(this.model().period!));
      return undefined;
    });
  }

  protected async download(): Promise<void> {
    const period = this.period();
    if (!period) return;
    try {
      const blob = await this.api.reportCsv(this.kind(), period.from, period.to);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `report-${this.kind()}-${period.from}-${period.to}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      this.messages.add({ severity: 'error', summary: 'Не вдалося завантажити файл', detail: toProblem(error).message });
    }
  }
}
