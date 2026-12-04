import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MakeReservationForm } from '../../../reservations/components/make-reservation-form/make-reservation-form';
import { ReservationsService } from '../../services/reservations-service/reservations-service';

@Component({ selector: 'gt-table-card', template: '' })
export class TableCard {
  private readonly reservations = inject(ReservationsService);
  private readonly router = inject(Router);
  protected readonly form = MakeReservationForm;

  constructor() {
    setInterval(() => undefined, 1000);
    window.addEventListener('storage', () => undefined);
  }

  isAdmin(role: string): boolean {
    return role === 'ADMIN';
  }
}
