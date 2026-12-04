import { Service, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, throwError } from 'rxjs';
import { AppRoute } from '@core/routing/app-route.enum';
import { AuthEndpoint } from '../auth-endpoint.enum';
import { RefreshResponse, SessionState } from '../session.model';
import { UserRole } from '../user-role.enum';

/** Owns tokens, the current user and role checks; the only place that touches them (FE-AUTH-04). */
@Service()
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly state = signal<SessionState | null>(null);
  private refreshInFlight: Observable<string> | null = null;

  readonly user = computed(() => this.state()?.user ?? null);
  readonly accessToken = computed(() => this.state()?.accessToken ?? null);
  readonly isSignedIn = computed(() => this.state() !== null);

  start(state: SessionState): void {
    this.state.set(state);
  }

  hasRole(role: UserRole): boolean {
    return this.user()?.roles.includes(role) ?? false;
  }

  hasAnyRole(roles: readonly UserRole[]): boolean {
    return roles.some(role => this.hasRole(role));
  }

  canRefresh(): boolean {
    return Boolean(this.state()?.refreshToken);
  }

  /** One shared refresh call for all concurrent 401s (FE-HTTP-03). */
  refreshAccessToken(): Observable<string> {
    this.refreshInFlight ??= this.http
      .post<RefreshResponse>(AuthEndpoint.Refresh, {
        refreshToken: this.state()?.refreshToken ?? '',
      })
      .pipe(
        map(response => {
          this.state.update(state => (state ? { ...state, accessToken: response.accessToken } : state));
          return response.accessToken;
        }),
        catchError((error: unknown) => {
          this.signOut();
          return throwError(() => error);
        }),
        finalize(() => (this.refreshInFlight = null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    return this.refreshInFlight;
  }

  signOut(): void {
    this.state.set(null);
    void this.router.navigate(['/', AppRoute.Login]);
  }
}
