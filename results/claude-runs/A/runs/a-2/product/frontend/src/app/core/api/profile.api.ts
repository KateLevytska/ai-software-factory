import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { User } from './models';

/** The signed-in account's own profile. */
@Injectable({ providedIn: 'root' })
export class ProfileApi {
  private readonly http = inject(HttpClient);

  update(profile: { firstName: string; lastName: string; phone: string | null }): Promise<User> {
    return firstValueFrom(this.http.patch<User>('/api/me', profile));
  }

  requestEmailChange(email: string, password: string): Promise<{ email: string }> {
    return firstValueFrom(this.http.post<{ email: string }>('/api/me/email', { email, password }));
  }

  confirmEmailChange(code: string): Promise<User> {
    return firstValueFrom(this.http.post<User>('/api/me/email/confirm', { code }));
  }

  changePassword(body: { currentPassword: string; password: string; passwordConfirmation: string }): Promise<void> {
    return firstValueFrom(this.http.post<void>('/api/me/password', body));
  }

  uploadPhoto(file: File): Promise<User> {
    return firstValueFrom(this.http.put<User>('/api/me/photo', file, { headers: new HttpHeaders({ 'Content-Type': file.type }) }));
  }

  deletePhoto(): Promise<User> {
    return firstValueFrom(this.http.delete<User>('/api/me/photo'));
  }
}
