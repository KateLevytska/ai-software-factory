import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { HotelCard, HotelDetails, HotelSort, Page, Room } from './models';

export interface HotelQuery {
  q?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  priceMin?: number;
  priceMax?: number;
  amenities?: string[];
  sort?: HotelSort;
  page?: number;
}

export interface RoomQuery {
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  rooms?: number;
  category?: string;
  excludeBookingId?: number;
}

export interface HotelOption {
  id: number;
  name: string;
  city: string;
}

/** Drops empty values so they do not reach the query string. */
export function toParams(query: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length) params = params.set(key, value.join(','));
    } else {
      params = params.set(key, String(value));
    }
  }
  return params;
}

/** Hotels and rooms everybody may see. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);

  hotels(query: HotelQuery): Promise<Page<HotelCard>> {
    return firstValueFrom(this.http.get<Page<HotelCard>>('/api/hotels', { params: toParams(query) }));
  }

  popular(): Promise<HotelCard[]> {
    return firstValueFrom(this.http.get<HotelCard[]>('/api/hotels/popular'));
  }

  hotelOptions(): Promise<HotelOption[]> {
    return firstValueFrom(this.http.get<HotelOption[]>('/api/hotels/options'));
  }

  hotel(id: number): Promise<HotelDetails> {
    return firstValueFrom(this.http.get<HotelDetails>(`/api/hotels/${id}`));
  }

  rooms(hotelId: number, query: RoomQuery): Promise<Room[]> {
    return firstValueFrom(this.http.get<Room[]>(`/api/hotels/${hotelId}/rooms`, { params: toParams(query) }));
  }
}
