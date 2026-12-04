import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect } from 'vitest';
import { NewBookingForm } from './new-booking-form';

@Component({
  imports: [NewBookingForm],
  template: `
    <ht-new-booking-form>
      <b slot="kind">kind</b>
      <b slot="hotel">hotel</b>
      <b slot="guest">guest</b>
      <b slot="stay">stay</b>
      <b slot="room">room</b>
      <b slot="notice">notice</b>
      <b slot="summary">summary</b>
    </ht-new-booking-form>
  `,
})
class Host {}

describe('NewBookingForm', () => {
  it('F-32 AC-1: lays the slots out in the order of the form, the stay in its own row', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    const order = Array.from(form.querySelectorAll('b')).map(item => item.textContent);
    expect(order).toEqual(['kind', 'hotel', 'guest', 'stay', 'room', 'notice', 'summary']);
    expect(form.querySelector('div')?.textContent).toBe('stay');
  });

  it('F-32 AC-1: a submit of the form (Enter in a field) does not reload the page', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const event = new Event('submit', { cancelable: true });
    fixture.nativeElement.querySelector('form').dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
