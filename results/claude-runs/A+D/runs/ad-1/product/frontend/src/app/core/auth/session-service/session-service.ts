import { Service, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, throwError } from 'rxjs';
import { Me, Session } from '@shared/api/generated/api-models';
import { AuthEndpoint } from '../auth-endpoint.enum';
import { SessionState } from '../session.model';
import { SESSION_STORAGE } from '../session-storage.config';
import { ROLE_HOME } from '../role-home.constants';
import { UserRole } from '../user-role.enum';

/** Where the session is kept between visits (DEF-SEC-03: localStorage). */
const STORAGE_KEY = 'ht.session';

const isSessionState = (value: unknown): value is SessionState =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as SessionState).accessToken === 'string' &&
  typeof (value as SessionState).refreshToken === 'string' &&
  typeof (value as SessionState).user?.role === 'string';

/** The session kept from the last visit, or none when there is none or it is not readable. */
function readStoredSession(storage: Storage): SessionState | null {
  const text = storage.getItem(STORAGE_KEY);
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    return isSessionState(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Owns the tokens and the signed-in user, the only place that touches them (FE-AUTH-04): one sign-in
 * for every role, the role read from the API's session (never chosen by the client), a shared refresh
 * on 401 (FE-HTTP-03) and the session kept in localStorage between visits (DEF-SEC-03).
 */
@Service()
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly storage = inject(SESSION_STORAGE);
  private readonly state = signal<SessionState | null>(readStoredSession(this.storage));
  private refreshInFlight: Observable<string> | null = null;

  readonly user = computed(() => this.state()?.user ?? null);
  readonly role = computed(() => this.state()?.user.role ?? null);
  readonly accessToken = computed(() => this.state()?.accessToken ?? null);
  readonly isSignedIn = computed(() => this.state() !== null);

  /** Starts the session the API answered with (sign-in, registration, an invitation). */
  start(session: Session): void {
    this.save({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      user: session.user,
    });
  }

  /**
   * After sign-in: back to the page the visitor came from (a hotel and its stay), else the area of
   * the role the API answered with (DEF-SEC-04).
   */
  navigateToLanding(returnUrl?: string): void {
    const role = this.role();
    const safe = returnUrl?.startsWith('/') && !returnUrl.startsWith('//');
    if (safe && returnUrl) void this.router.navigateByUrl(returnUrl);
    else void this.router.navigate(role ? [...ROLE_HOME[role]] : ['/']);
  }

  /** The account changed (the profile): the session keeps its tokens. */
  updateUser(user: Me): void {
    const state = this.state();
    if (state) this.save({ ...state, user });
  }

  hasRole(role: UserRole): boolean {
    return this.role() === role;
  }

  hasAnyRole(roles: readonly UserRole[]): boolean {
    return roles.some(role => this.hasRole(role));
  }

  canRefresh(): boolean {
    return Boolean(this.state()?.refreshToken);
  }

  /** One shared refresh call for all concurrent 401s; a refresh token is used once (FE-HTTP-03). */
  refreshAccessToken(): Observable<string> {
    this.refreshInFlight ??= this.http
      .post<Session>(AuthEndpoint.Refresh, { refreshToken: this.state()?.refreshToken ?? '' })
      .pipe(
        map(session => {
          this.start(session);
          return session.accessToken;
        }),
        catchError((error: unknown) => {
          this.end();
          return throwError(() => error);
        }),
        finalize(() => (this.refreshInFlight = null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    return this.refreshInFlight;
  }

  /** Ends the session on the server and here, then goes home. */
  signOut(): void {
    if (this.state())
      this.http.post<void>(AuthEndpoint.Logout, null).subscribe({ error: () => undefined });
    this.end();
  }

  private end(): void {
    this.state.set(null);
    this.storage.removeItem(STORAGE_KEY);
    void this.router.navigate(['/']);
  }

  private save(state: SessionState): void {
    this.state.set(state);
    this.storage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}
