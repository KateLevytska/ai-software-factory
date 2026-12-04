import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Role, StaffInput } from '@shared/api/generated/api-models';
import { typeInto } from '../../../../testing/form-fixtures';
import { ADD_STAFF_TEXT } from '../../models/admin-staff.constants';
import { AddStaffDialog } from './add-staff-dialog';

describe('AddStaffDialog', () => {
  let fixture: ComponentFixture<AddStaffDialog>;
  let invited: StaffInput[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AddStaffDialog] }).compileComponents();
    fixture = TestBed.createComponent(AddStaffDialog);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('hotels', [{ label: 'Опера', value: 'hotel-1' }]);
    invited = [];
    fixture.componentInstance.invited.subscribe(input => invited.push(input));
    await fixture.whenStable();
  });

  const findInvite = () =>
    [...document.querySelectorAll<HTMLButtonElement>('.p-dialog button')].find(
      button => button.textContent?.trim() === ADD_STAFF_TEXT.save
    );

  it('F-10 AC-2: a receptionist is not invited without a hotel @BKG-STAFF-001', async () => {
    typeInto(document.body, ADD_STAFF_TEXT.email, 'new@mail.com');
    await fixture.whenStable();
    expect(document.body.textContent).toContain(ADD_STAFF_TEXT.hotel);
    expect(findInvite()?.disabled).toBe(true);
  });

  it('F-10 AC-2: invites with the e-mail, the role and the hotel @BKG-STAFF-001', async () => {
    typeInto(document.body, ADD_STAFF_TEXT.email, 'new@mail.com');
    const model = (
      fixture.componentInstance as unknown as {
        model: { update: (change: (value: object) => object) => void };
      }
    ).model;
    model.update(value => ({ ...value, hotelId: 'hotel-1' }));
    await fixture.whenStable();
    document.querySelector('.p-dialog form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(invited).toEqual([
      { email: 'new@mail.com', role: Role.Receptionist, hotelId: 'hotel-1' },
    ]);
  });
});
