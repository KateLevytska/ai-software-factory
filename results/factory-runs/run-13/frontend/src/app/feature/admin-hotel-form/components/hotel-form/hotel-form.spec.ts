import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { HOTEL_FORM_TEXT } from '../../models/hotel-form.constants';
import { EMPTY_HOTEL_FORM, type HotelFormModel } from '../../models/hotel-form.model';
import { HotelForm } from './hotel-form';

const VALID: HotelFormModel = {
  ...EMPTY_HOTEL_FORM,
  name: 'Forest Lodge',
  city: 'Яремче',
  country: 'Україна',
  stars: '4',
  timeZone: 'Europe/Kyiv',
  mapLink: 'https://maps.app.goo.gl/x',
};

describe('HotelForm', () => {
  let fixture: ComponentFixture<HotelForm>;
  let element: HTMLElement;
  const emitted: HotelFormModel[] = [];

  const save = (): HTMLButtonElement =>
    [...element.querySelectorAll('button')].find(
      button => button.textContent?.trim() === HOTEL_FORM_TEXT.save
    )!;
  const setInput = async (name: string, inputs: Record<string, unknown>): Promise<void> => {
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    await fixture.whenStable();
    void name;
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    emitted.length = 0;
    await TestBed.configureTestingModule({
      imports: [HotelForm],
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(HotelForm);
    fixture.componentInstance.submitted.subscribe(values => emitted.push(values));
    fixture.componentRef.setInput('backLink', ['/admin/hotels']);
    element = fixture.nativeElement;
  });

  it('F-34 AC-1 @BKG-RES-001: shows the sections of the design in order, with the photos slot at the end and «Назад» beside «Зберегти»', async () => {
    await setInput('value', { value: EMPTY_HOTEL_FORM });

    expect([...element.querySelectorAll('h2')].map(heading => heading.textContent?.trim())).toEqual(
      [
        HOTEL_FORM_TEXT.sectionPlace,
        HOTEL_FORM_TEXT.sectionTime,
        HOTEL_FORM_TEXT.sectionPeople,
        HOTEL_FORM_TEXT.sectionPhotos,
      ]
    );
    const actions = element.querySelector('ht-form-actions')!;
    expect(actions.querySelector('a')?.textContent?.trim()).toBe(HOTEL_FORM_TEXT.back);
    expect(actions.querySelector('a')?.getAttribute('href')).toBe('/admin/hotels');
  });

  it('F-34 AC-3: «Зберегти» is off while a field is invalid or a photo is on its way, and sends nothing then', async () => {
    await setInput('value', { value: EMPTY_HOTEL_FORM });
    expect(save().disabled).toBe(true);
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(emitted).toEqual([]);
    expect(element.textContent).toContain(HOTEL_FORM_TEXT.nameRequired);
    expect(element.textContent).toContain(HOTEL_FORM_TEXT.timeZoneRequired);

    await setInput('value', { value: VALID, photosBusy: true });
    expect(save().disabled).toBe(true);
    await setInput('value', { photosBusy: false });
    expect(save().disabled).toBe(false);
  });

  it('F-34 AC-3: a valid form emits its values once, and while it is busy the save is disabled', async () => {
    await setInput('value', { value: VALID });
    save().click();
    await fixture.whenStable();
    expect(emitted).toEqual([VALID]);

    await setInput('value', { saveStatus: { pending: true, failure: null } });
    expect(save().disabled).toBe(true);
    expect(save().textContent?.trim()).toBe(HOTEL_FORM_TEXT.save);
  });

  it('F-34 AC-4: a failure no field explains shows its own state with a retry that sends the values again', async () => {
    await setInput('value', {
      value: VALID,
      saveStatus: { pending: false, failure: HOTEL_FORM_TEXT.errorHint },
    });
    expect(element.textContent).toContain(HOTEL_FORM_TEXT.errorTitle);

    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === HOTEL_FORM_TEXT.retry)!
      .click();
    await fixture.whenStable();

    expect(emitted).toEqual([VALID]);
  });

  it('F-34 AC-1 @BKG-STAFF-001: says the receptionists could not be read, keeps the save off and reports the retry', async () => {
    let retries = 0;
    fixture.componentInstance.receptionistsRetry.subscribe(() => retries++);
    await setInput('value', { value: VALID, receptionistsFailed: true });

    expect(element.textContent).toContain(HOTEL_FORM_TEXT.receptionistsFailed);
    expect(save().disabled).toBe(true);
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === HOTEL_FORM_TEXT.retry)!
      .click();
    expect(retries).toBe(1);
  });
});
