import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { FormView } from '@shared/models/form-view.enum';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { LeaveQuestion } from '@shared/services/leave-question/leave-question';
import { FormPage } from './form-page';

@Component({
  imports: [FormPage],
  template: `
    <ht-form-page
      [view]="view()"
      notFoundTitle="Номер не знайдено"
      notFoundHint="Його, мабуть, уже видалено."
      loadFailedTitle="Не вдалося завантажити номер"
      title="Змінити номер"
      lead="Стандарт 101"
      [leave]="leave"
      leaveQuestion="Зміни номера не збережено."
      [listLink]="['/admin/hotels']"
      (retry)="retries = retries + 1"
    >
      @if (view() === 'form') {
        <p>форма</p>
      }
    </ht-form-page>
  `,
})
class Host {
  readonly view = signal(FormView.Form);
  retries = 0;
  readonly leave = new LeaveQuestion();
}

describe('FormPage', () => {
  let fixture: ComponentFixture<Host>;
  const findElement = (): HTMLElement => fixture.nativeElement;

  async function show(view: FormView): Promise<void> {
    fixture.componentInstance.view.set(view);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('F-35 AC-3: shows the page’s form while the view is the form, and neither state of a failed read', () => {
    expect(findElement().textContent).toContain('форма');
    expect(findElement().textContent).not.toContain('Не вдалося завантажити номер');
  });

  it('F-35 AC-1: a record that is not there says so and leads back to the list', async () => {
    await show(FormView.NotFound);

    expect(findElement().textContent).toContain('Номер не знайдено');
    expect(findElement().textContent).not.toContain('форма');
    const link = [...findElement().querySelectorAll('a')].find(item =>
      item.textContent?.includes(COMMON_TEXT.toList)
    );
    expect(link?.getAttribute('href')).toBe('/admin/hotels');
  });

  it('F-35 AC-1: a failed read says what failed and «Повторити» asks the page to read again', async () => {
    await show(FormView.Error);
    expect(findElement().textContent).toContain('Не вдалося завантажити номер');

    const retry = [...findElement().querySelectorAll('button')].find(
      button => button.textContent?.trim() === COMMON_TEXT.retry
    );
    retry!.click();

    expect(fixture.componentInstance.retries).toBe(1);
  });

  it('F-35 AC-2: the form of a record has its title and the record it is about', () => {
    expect(findElement().querySelector('h1')?.textContent?.trim()).toBe('Змінити номер');
    expect(findElement().textContent).toContain('Стандарт 101');
  });

  it('F-35 AC-3: the question before leaving shows its words; «Залишитись» answers that the form stays', async () => {
    const answer = fixture.componentInstance.leave.ask();
    await fixture.whenStable();
    const dialog = document.body.querySelector('[role="dialog"]')!;

    expect(dialog.textContent).toContain('Зміни номера не збережено.');
    [...dialog.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === COMMON_TEXT.leaveStay)!
      .click();

    expect(await answer).toBe(false);
  });
});
