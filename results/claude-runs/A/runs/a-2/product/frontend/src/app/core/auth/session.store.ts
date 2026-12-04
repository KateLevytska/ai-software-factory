import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Role, Session, User } from '../api/models';

const TOKEN_KEY = 'yourchoice.session';

/** Where each role works after signing in. */
export const HOME_OF: Record<Role, string> = {
  customer: '/profile/bookings',
  receptionist: '/desk',
  admin: '/admin/staff',
};

/** The signed-in account: the token is kept in the browser, the account comes from the API. */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly token = signal<string | null>(readToken());
  readonly user = signal<User | null>(null);
  readonly signedIn = computed(() => this.user() !== null);
  readonly role = computed(() => this.user()?.role ?? null);

  /** Restores the account of a kept token at start. */
  async restore(): Promise<void> {
    if (!this.token()) return;
    try {
      const { user } = await firstValueFrom(this.http.get<{ user: User }>('/api/auth/session'));
      this.user.set(user);
    } catch {
      this.forget();
    }
  }

  /** Signs in: the client sends only the e-mail and the password; the role comes from the server. */
  async login(email: string, password: string): Promise<User> {
    return this.start(await firstValueFrom(this.http.post<Session>('/api/auth/login', { email, password })));
  }

  start(session: Session): User {
    localStorage.setItem(TOKEN_KEY, session.token);
    this.token.set(session.token);
    this.user.set(session.user);
    return session.user;
  }

  update(user: User): void {
    this.user.set(user);
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', {}));
    } finally {
      this.forget();
      await this.router.navigateByUrl('/');
    }
  }

  /** Drops the session on this device (the token expired or the account was blocked). */
  forget(): void {
    localStorage.removeItem(TOKEN_KEY);
    this.token.set(null);
    this.user.set(null);
  }

  homeOf(user: User): string {
    return HOME_OF[user.role];
  }
}

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
