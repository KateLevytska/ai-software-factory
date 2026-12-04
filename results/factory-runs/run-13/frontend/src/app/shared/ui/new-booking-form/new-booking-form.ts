import { Component } from '@angular/core';

/**
 * The content of the dialog «Нове бронювання» (`ht-new-booking-form`, UC-18): who the booking is for
 * (slot `kind`), the hotel (slot `hotel`, only for one who serves several), the guest's data (slot
 * `guest`), the dates and guests (slot `stay`, one row from `sm`), the free rooms (slot `room`), a
 * notice (slot `notice`) and the price (slot `summary`). It only lays them out; the form's fields
 * and rules are the dialog's.
 */
@Component({
  selector: 'ht-new-booking-form',
  templateUrl: './new-booking-form.html',
  host: { class: 'contents' },
})
export class NewBookingForm {}
