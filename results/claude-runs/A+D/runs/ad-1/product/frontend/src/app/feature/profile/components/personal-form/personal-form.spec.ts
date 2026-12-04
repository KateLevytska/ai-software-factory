import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ProfileInput } from '@shared/api/generated/api-models';
import { submitForm, typeInto } from '../../../../testing/form-fixtures';
import { PROFILE_TEXT } from '../../models/profile.constants';
import { PersonalForm } from './personal-form';

describe('PersonalForm', () => {
  it('F-07 AC-5: opens with the account values and saves the name and phone @DEF-ACC-12', async () => {
    await TestBed.configureTestingModule({ imports: [PersonalForm] }).compileComponents();
    const fixture = TestBed.createComponent(PersonalForm);
    fixture.componentRef.setInput('initial', { firstName: 'Олена', lastName: 'Коваль', phone: '' });
    const saved: ProfileInput[] = [];
    fixture.componentInstance.saved.subscribe(value => saved.push(value));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    typeInto(element, PROFILE_TEXT.phone, '0501234567');
    await fixture.whenStable();
    expect(element.textContent).toContain('+380XXXXXXXXX');
    typeInto(element, PROFILE_TEXT.phone, '+380501234567');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    expect(saved).toEqual([{ firstName: 'Олена', lastName: 'Коваль', phone: '+380501234567' }]);
  });
});
