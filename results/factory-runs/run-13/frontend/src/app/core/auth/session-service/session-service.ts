import { DestroyRef, Service, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, tap, throwError } from 'rxjs';
import { AppRoute } from '@core/routing/app-route.enum';
import type { Session } from '@shared/api/generated/api-models';
import { AUTH_CONFIG } from '../auth.config';
import { AuthEndpoint } from '../auth-endpoint.enum';
import { buildLoginQuery } from '../build-login-query.util';
import { calculateRefreshDelay } from '../calculate-refresh-delay.util';
import { parseStoredSession } from '../parse-stored-session.util';
import { UserRole } from '../user-role.enum';

/**
 * Owns the session — tokens, the signed-in user, role checks — and is the only place that touches
 * them and their storage (FE-AUTH-04). The session is kept in `localStorage` (DEF-SEC-03) and its
 * access token is refreshed ahead of its expiry; concurrent refreshes share one request (FE-HTTP-03).
 */
@Service()
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly state = signal<Session | null>(null);
  private refreshInFlight: Observable<string> | null = null;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;

  readonly user = computed(() => this.state()?.user ?? null);
  readonly accessToken = computed(() => this.state()?.accessToken ?? null);
  readonly isSignedIn = computed(() => this.state() !== null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopRefreshTimer());
  }

  /** Takes the session kept by an earlier visit, if any: run once before the first navigation. */
  restore(): void {
    const stored = parseStoredSession(localStorage.getItem(AUTH_CONFIG.storageKey));
    if (stored) this.start(stored);
  }

  /** Begins a session from the answer of the API (sign-in, refresh): keeps it and plans its refresh. */
  start(session: Session): void {
    this.state.set(session);
    localStorage.setItem(AUTH_CONFIG.storageKey, JSON.stringify(session));
    this.planRefresh(session);
  }

  hasRole(role: UserRole): boolean {
    return this.user()?.role === role;
  }

  hasAnyRole(roles: readonly UserRole[]): boolean {
    return roles.some(role => this.hasRole(role));
  }

  canRefresh(): boolean {
    return Boolean(this.state()?.refreshToken);
  }

  /** One shared refresh call for the timer and all concurrent 401s; a failed one ends the session (FE-HTTP-03). */
  refreshAccessToken(): Observable<string> {
    this.refreshInFlight ??= this.http
      .post<Session>(AuthEndpoint.Refresh, { refreshToken: this.state()?.refreshToken ?? '' })
      .pipe(
        tap(session => this.start(session)),
        map(session => session.accessToken),
        catchError((error: unknown) => {
          this.removeExpiredSession();
          return throwError(() => error);
        }),
        finalize(() => (this.refreshInFlight = null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    return this.refreshInFlight;
  }

  /**
   * The person signs out: the API ends the session, and here it is removed whatever the answer.
   * The caller leaves the page.
   */
  signOut(): Observable<void> {
    return this.http.post<void>(AuthEndpoint.SignOut, null).pipe(finalize(() => this.clear()));
  }

  /** The session is no longer good (refresh failed, a request is refused after it): removes it and opens the sign-in page with the page the person was on. */
  removeExpiredSession(): void {
    if (!this.isSignedIn()) return;
    const returnUrl = this.router.url;
    this.clear();
    void this.router.navigate(['/', AppRoute.Login], { queryParams: buildLoginQuery(returnUrl) });
  }

  private clear(): void {
    this.stopRefreshTimer();
    this.state.set(null);
    localStorage.removeItem(AUTH_CONFIG.storageKey);
  }

  private planRefresh(session: Session): void {
    this.stopRefreshTimer();
    const delay = calculateRefreshDelay(
      session.expiresAt,
      Date.now(),
      AUTH_CONFIG.refreshBeforeExpiryMs
    );
    this.refreshTimer = setTimeout(
      () => this.refreshAccessToken().subscribe({ error: () => undefined }),
      delay
    );
  }

  private stopRefreshTimer(): void {
    if (this.refreshTimer !== null) clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
  }
}
