import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DeskBookingInput } from '@shared/api/generated/api-models';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { buildStayLimits } from '@shared/utils/build-stay-limits.util';
import { typeInto } from '../../../../testing/form-fixtures';
import { DeskRoomsQuery } from '../../models/desk-query.model';
import { CREATE_TEXT } from '../../models/reception.constants';
import { CreateBookingDialog } from './create-booking-dialog';

const STAY = { checkIn: '2027-03-10', checkOut: '2027-03-12' };

describe('CreateBookingDialog', () => {
  let fixture: ComponentFixture<CreateBookingDialog>;
  let created: DeskBookingInput[];
  let queries: (DeskRoomsQuery | undefined)[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CreateBookingDialog] }).compileComponents();
    fixture = TestBed.createComponent(CreateBookingDialog);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('hotels', [{ id: 'hotel-1', name: 'Опера' }]);
    fixture.componentRef.setInput('limits', buildStayLimits(new Date('2027-03-01')));
    created = [];
    queries = [];
    fixture.componentInstance.created.subscribe(input => created.push(input));
    fixture.componentInstance.queryChange.subscribe(query => queries.push(query));
    await fixture.whenStable();
  });

  async function chooseStayAndRoom(): Promise<void> {
    fixture.debugElement.query(By.directive(DateRangeField)).componentInstance.value.set(STAY);
    await fixture.whenStable();
    fixture.componentRef.setInput('rooms', [{ label: 'Стандарт 101', value: 'room-1' }]);
    await fixture.whenStable();
    const model = (
      fixture.componentInstance as unknown as {
        model: { update: (change: (value: object) => object) => void };
      }
    ).model;
    model.update(value => ({ ...value, roomId: 'room-1' }));
    await fixture.whenStable();
  }

  function save(): void {
    document.querySelector<HTMLFormElement>('.p-dialog form')?.dispatchEvent(new Event('submit'));
  }

  it('F-08 AC-4: books for a visitor with the name and phone, the only hotel taken @BKG-DESK-001', async () => {
    typeInto(document.body, CREATE_TEXT.firstName, 'Іван');
    typeInto(document.body, CREATE_TEXT.lastName, 'Петренко');
    typeInto(document.body, CREATE_TEXT.phone, '+380671234567');
    await chooseStayAndRoom();
    expect(queries.at(-1)).toEqual({ hotelId: 'hotel-1', ...STAY, guests: 1 });
    save();
    await fixture.whenStable();
    expect(created).toEqual([
      {
        roomId: 'room-1',
        ...STAY,
        guests: 1,
        visitor: { firstName: 'Іван', lastName: 'Петренко', phone: '+380671234567' },
      },
    ]);
  });

  it('F-08 AC-4: books for a customer by e-mail and asks no visitor fields @BKG-DESK-001', async () => {
    [...document.querySelectorAll<HTMLElement>('.p-togglebutton, [role="radio"], button')]
      .find(item => item.textContent?.trim() === CREATE_TEXT.kinds.customer)
      ?.click();
    await fixture.whenStable();
    typeInto(document.body, CREATE_TEXT.email, 'olena@mail.com');
    await chooseStayAndRoom();
    save();
    await fixture.whenStable();
    expect(created).toEqual([
      { roomId: 'room-1', ...STAY, guests: 1, customerEmail: 'olena@mail.com' },
    ]);
  });

  it('F-08 AC-4: creates nothing while the visitor has no phone', async () => {
    typeInto(document.body, CREATE_TEXT.firstName, 'Іван');
    typeInto(document.body, CREATE_TEXT.lastName, 'Петренко');
    await chooseStayAndRoom();
    save();
    await fixture.whenStable();
    expect(created).toEqual([]);
  });
});
