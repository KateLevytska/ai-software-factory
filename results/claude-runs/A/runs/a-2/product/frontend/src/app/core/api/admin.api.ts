import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toParams } from './catalog.api';
import type { AdminHotel, HotelReportRow, Photo, ReceptionistReportRow, Room, StaffMember } from './models';

export interface NewStaff {
  email: string;
  firstName: string;
  lastName: string;
  role: 'receptionist' | 'admin';
  hotelId: number | null;
}

export interface HotelInput {
  name: string;
  city: string;
  address: string;
  timeZone: string;
  description: string;
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
}

export interface RoomInput {
  number: string;
  name: string;
  category: string;
  capacity: number;
  pricePerNight: number;
  area: number | null;
  beds: string;
  description: string;
  amenities: string[];
  active: boolean;
}

export type ReportKind = 'hotels' | 'receptionists';

/** The admin area: staff, hotels and rooms, reports. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  staff(includeArchived: boolean): Promise<StaffMember[]> {
    return firstValueFrom(this.http.get<StaffMember[]>('/api/admin/staff', { params: toParams({ includeArchived }) }));
  }

  addStaff(member: NewStaff): Promise<StaffMember> {
    return firstValueFrom(this.http.post<StaffMember>('/api/admin/staff', member));
  }

  staffAction(id: number, action: 'block' | 'unblock' | 'archive' | 'invite'): Promise<StaffMember> {
    return firstValueFrom(this.http.post<StaffMember>(`/api/admin/staff/${id}/${action}`, {}));
  }

  hotels(): Promise<AdminHotel[]> {
    return firstValueFrom(this.http.get<AdminHotel[]>('/api/admin/hotels'));
  }

  createHotel(hotel: HotelInput): Promise<AdminHotel> {
    return firstValueFrom(this.http.post<AdminHotel>('/api/admin/hotels', hotel));
  }

  updateHotel(id: number, hotel: HotelInput): Promise<AdminHotel> {
    return firstValueFrom(this.http.put<AdminHotel>(`/api/admin/hotels/${id}`, hotel));
  }

  addHotelPhoto(id: number, file: File): Promise<Photo> {
    return firstValueFrom(this.http.post<Photo>(`/api/admin/hotels/${id}/photos`, file, { headers: imageHeaders(file) }));
  }

  deletePhoto(photoId: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/api/admin/photos/${photoId}`));
  }

  rooms(hotelId: number): Promise<Room[]> {
    return firstValueFrom(this.http.get<Room[]>(`/api/admin/hotels/${hotelId}/rooms`));
  }

  createRoom(hotelId: number, room: RoomInput): Promise<Room> {
    return firstValueFrom(this.http.post<Room>(`/api/admin/hotels/${hotelId}/rooms`, room));
  }

  updateRoom(id: number, room: RoomInput): Promise<Room> {
    return firstValueFrom(this.http.put<Room>(`/api/admin/rooms/${id}`, room));
  }

  addRoomPhoto(id: number, file: File): Promise<Photo> {
    return firstValueFrom(this.http.post<Photo>(`/api/admin/rooms/${id}/photos`, file, { headers: imageHeaders(file) }));
  }

  hotelReport(from: string, to: string): Promise<HotelReportRow[]> {
    return firstValueFrom(this.http.get<HotelReportRow[]>('/api/admin/reports/hotels', { params: toParams({ from, to }) }));
  }

  receptionistReport(from: string, to: string): Promise<ReceptionistReportRow[]> {
    return firstValueFrom(this.http.get<ReceptionistReportRow[]>('/api/admin/reports/receptionists', { params: toParams({ from, to }) }));
  }

  /** The CSV file the server builds for the report. */
  reportCsv(kind: ReportKind, from: string, to: string): Promise<Blob> {
    return firstValueFrom(this.http.get(`/api/admin/reports/${kind}.csv`, { params: toParams({ from, to }), responseType: 'blob' }));
  }
}

function imageHeaders(file: File): HttpHeaders {
  return new HttpHeaders({ 'Content-Type': file.type });
}
