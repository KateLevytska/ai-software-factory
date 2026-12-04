import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { FormFooter } from './form-footer';

describe('FormFooter', () => {
  let fixture: ComponentFixture<FormFooter>;
  let retries: number;
  const findSave = (): HTMLButtonElement =>
    [...fixture.nativeElement.querySelectorAll('button')].find(
      (button: HTMLButtonElement) => button.textContent?.trim() === COMMON_TEXT.save
    );
  const setInputs = async (inputs: Record<string, unknown>): Promise<void> => {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    retries = 0;
    await TestBed.configureTestingModule({
      imports: [FormFooter],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(FormFooter);
    fixture.componentInstance.retry.subscribe(() => retries++);
    fixture.componentRef.setInput('errorTitle', 'Не вдалося зберегти номер');
    fixture.componentRef.setInput('backLink', ['/admin/hotels/h-1/rooms']);
    await fixture.whenStable();
  });

  it('F-35 AC-3: «Назад» leads to the list and «Зберегти» is a submit button that is off while the form says so', async () => {
    const back = [...fixture.nativeElement.querySelectorAll('a')].find(
      (link: HTMLAnchorElement) => link.textContent?.trim() === COMMON_TEXT.back
    );
    expect(back?.getAttribute('href')).toBe('/admin/hotels/h-1/rooms');
    expect(findSave().type).toBe('submit');
    expect(findSave().disabled).toBe(false);

    await setInputs({ disabled: true });
    expect(findSave().disabled).toBe(true);
  });

  it('F-35 AC-3: while the request runs the save is busy and off', async () => {
    await setInputs({ status: { pending: true, failure: null } });

    expect(findSave().disabled).toBe(true);
  });

  it('F-35 AC-3: a failure no field explains shows its words under the title with a retry', async () => {
    await setInputs({ status: { pending: false, failure: 'Значення збережено у формі.' } });
    expect(fixture.nativeElement.textContent).toContain('Не вдалося зберегти номер');
    expect(fixture.nativeElement.textContent).toContain('Значення збережено у формі.');

    [...fixture.nativeElement.querySelectorAll('button')]
      .find((button: HTMLButtonElement) => button.textContent?.trim() === COMMON_TEXT.retry)
      .click();

    expect(retries).toBe(1);
  });
});
