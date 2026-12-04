import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toParams } from './catalog.api';
import type { Booking, BookingStatus, DeskHotel, Page, Room, StayRequest } from './models';

/** A customer's own bookings. */
@Injectable({ providedIn: 'root' })
export class BookingsApi {
  private readonly http = inject(HttpClient);

  mine(): Promise<Booking[]> {
    return firstValueFrom(this.http.get<Booking[]>('/api/bookings'));
  }

  create(stay: StayRequest & { phone?: string }): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>('/api/bookings', stay));
  }

  change(id: number, stay: StayRequest): Promise<Booking> {
    return firstValueFrom(this.http.patch<Booking>(`/api/bookings/${id}`, stay));
  }

  cancel(id: number): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>(`/api/bookings/${id}/cancel`, {}));
  }

  review(id: number, review: { stars: number | null; comment: string | null }): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>(`/api/bookings/${id}/review`, review));
  }
}

export interface DeskQuery {
  from?: string;
  to?: string;
  roomId?: number;
  status?: BookingStatus;
  guest?: string;
  page?: number;
}

export type DeskBookingRequest = StayRequest &
  ({ customerEmail: string } | { visitor: { name: string; phone: string; email: string | null } });

/** The front desk of the receptionist's hotel. */
@Injectable({ providedIn: 'root' })
export class DeskApi {
  private readonly http = inject(HttpClient);

  hotel(): Promise<DeskHotel> {
    return firstValueFrom(this.http.get<DeskHotel>('/api/desk/hotel'));
  }

  rooms(): Promise<Room[]> {
    return firstValueFrom(this.http.get<Room[]>('/api/desk/rooms'));
  }

  bookings(query: DeskQuery): Promise<Page<Booking>> {
    return firstValueFrom(this.http.get<Page<Booking>>('/api/desk/bookings', { params: toParams(query) }));
  }

  booking(id: number): Promise<Booking> {
    return firstValueFrom(this.http.get<Booking>(`/api/desk/bookings/${id}`));
  }

  create(request: DeskBookingRequest): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>('/api/desk/bookings', request));
  }

  confirm(id: number): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>(`/api/desk/bookings/${id}/confirm`, {}));
  }

  requestCall(id: number): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>(`/api/desk/bookings/${id}/request-call`, {}));
  }

  reject(id: number, reason: string): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>(`/api/desk/bookings/${id}/reject`, { reason }));
  }

  cancel(id: number): Promise<Booking> {
    return firstValueFrom(this.http.post<Booking>(`/api/desk/bookings/${id}/cancel`, {}));
  }

  change(id: number, stay: StayRequest): Promise<Booking> {
    return firstValueFrom(this.http.patch<Booking>(`/api/desk/bookings/${id}`, stay));
  }
}
