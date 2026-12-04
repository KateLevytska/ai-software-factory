import { Service, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { Session } from '@shared/api/generated/api-models';
import { pickLandingUrl } from '../pick-landing-url.util';
import { SessionService } from '../session-service/session-service';

/** What every page that signs a person in does with the session the API answers: keep it and lead the person on. */
@Service()
export class LandingService {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  /** Keeps the session and opens the page the person wanted, else the area of their role (UC-4, UC-5). */
  enter(session: Session, returnUrl: string | undefined): void {
    this.session.start(session);
    void this.router.navigateByUrl(pickLandingUrl(returnUrl, session.user.role));
  }
}
