import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { ROOM_FORM_TEXT } from '../../models/room-form.constants';
import { EMPTY_ROOM_FORM, type RoomFormModel } from '../../models/room-form.model';
import { RoomForm } from './room-form';

const VALID: RoomFormModel = {
  name: 'Стандарт 101',
  category: 'DOUBLE',
  roomsCount: 1,
  capacity: 2,
  area: 25,
  pricePerNight: 2200,
  description: 'Світлий номер із балконом.',
  features: ['wifi', 'balcony'],
};

describe('RoomForm', () => {
  let fixture: ComponentFixture<RoomForm>;
  let element: HTMLElement;
  const emitted: RoomFormModel[] = [];

  const save = (): HTMLButtonElement =>
    [...element.querySelectorAll('button')].find(
      button => button.textContent?.trim() === ROOM_FORM_TEXT.save
    )!;
  const findInput = (name: string): HTMLInputElement | null =>
    element.querySelector(`input[aria-label="${name}"]`);
  const readShown = (name: string): string | undefined =>
    findInput(name)?.value.replace(/\s/g, ' ');
  const setInputs = async (inputs: Record<string, unknown>): Promise<void> => {
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    emitted.length = 0;
    await TestBed.configureTestingModule({
      imports: [RoomForm],
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RoomForm);
    fixture.componentInstance.submitted.subscribe(values => emitted.push(values));
    fixture.componentRef.setInput('backLink', ['/admin/hotels/h-1/rooms']);
    element = fixture.nativeElement;
  });

  it('F-35 AC-2: shows the sections of the design in order, the photos slot at the end and «Назад» beside «Зберегти»', async () => {
    await setInputs({ value: EMPTY_ROOM_FORM });

    expect([...element.querySelectorAll('h2')].map(heading => heading.textContent?.trim())).toEqual(
      [ROOM_FORM_TEXT.sectionMain, ROOM_FORM_TEXT.sectionDescription, ROOM_FORM_TEXT.sectionPhotos]
    );
    const actions = element.querySelector('ht-form-actions')!;
    expect(actions.querySelector('a')?.textContent?.trim()).toBe(ROOM_FORM_TEXT.back);
    expect(actions.querySelector('a')?.getAttribute('href')).toBe('/admin/hotels/h-1/rooms');
  });

  it('F-35 AC-2 @BKG-RES-001: a room’s values open in the form and every number shows its unit', async () => {
    await setInputs({ value: VALID });

    expect(findInput(ROOM_FORM_TEXT.name)?.value).toBe('Стандарт 101');
    expect(readShown(ROOM_FORM_TEXT.roomsCount)).toBe('1 кімната');
    expect(readShown(ROOM_FORM_TEXT.capacity)).toBe('2 гості');
    expect(readShown(ROOM_FORM_TEXT.area)).toBe('25 м²');
    expect(readShown(ROOM_FORM_TEXT.price)).toBe('2 200 ₴ за ніч');
    expect(element.textContent).toContain(`${VALID.description.length} / 300`);
  });

  it('F-35 AC-3 @BKG-INV-002: «Зберегти» is off while a field is missing or wrong, and the errors show once it is pressed', async () => {
    await setInputs({ value: EMPTY_ROOM_FORM });
    expect(save().disabled).toBe(true);
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(emitted).toEqual([]);
    expect(element.textContent).toContain(ROOM_FORM_TEXT.nameRequired);
    expect(element.textContent).toContain(ROOM_FORM_TEXT.categoryRequired);
    expect(element.textContent).toContain(ROOM_FORM_TEXT.capacityInvalid);
    expect(element.textContent).toContain(ROOM_FORM_TEXT.priceInvalid);

    await setInputs({ value: { ...VALID, capacity: 0 } });
    expect(save().disabled).toBe(true);
    await setInputs({ value: { ...VALID, pricePerNight: 0 } });
    expect(save().disabled).toBe(true);
  });

  it('F-35 AC-3: a valid form emits its values once; a photo on its way keeps the save off and a running request makes it busy', async () => {
    await setInputs({ value: VALID });
    save().click();
    await fixture.whenStable();
    expect(emitted).toEqual([VALID]);

    await setInputs({ photosBusy: true });
    expect(save().disabled).toBe(true);
    await setInputs({ photosBusy: false, saveStatus: { pending: true, failure: null } });
    expect(save().disabled).toBe(true);
  });

  it('F-35 AC-3: a server refusal shows in words at its field and goes once the field changes', async () => {
    await setInputs({
      value: VALID,
      refusals: {
        pricePerNight: {
          sentValue: '2200',
          error: { kind: 'pricePerNight', message: ROOM_FORM_TEXT.refused.pricePerNight },
        },
      },
    });
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(element.textContent).toContain(ROOM_FORM_TEXT.refused.pricePerNight);
    expect(save().disabled).toBe(true);

    await setInputs({ value: { ...VALID, pricePerNight: 2300 } });
    expect(element.textContent).not.toContain(ROOM_FORM_TEXT.refused.pricePerNight);
    expect(save().disabled).toBe(false);
  });

  it('F-35 AC-3: a failure no field explains shows its own state with a retry that sends the values again', async () => {
    await setInputs({
      value: VALID,
      saveStatus: { pending: false, failure: ROOM_FORM_TEXT.errorHint },
    });
    expect(element.textContent).toContain(ROOM_FORM_TEXT.errorTitle);

    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === ROOM_FORM_TEXT.retry)!
      .click();
    await fixture.whenStable();

    expect(emitted).toEqual([VALID]);
  });
});
