import {
  ApplicationConfig,
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { environment } from '@env/environment';
import { PRIMEUI_LICENSE } from '@env/primeui-license';
import { SessionService } from '@core/auth/session-service/session-service';
import { LOCALE_DATA } from '@core/config/locale.config';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { APP_INTERCEPTORS } from '@core/http/app-interceptors';
import { AppPreset } from '@core/theme/app-preset';
import { CONTROL_PASS_THROUGH } from '@core/theme/control-pass-through';
import { buildCalendarTranslation } from '@shared/utils/build-calendar-translation.util';
import { routes } from './app.routes';

// Dates, numbers and plurals in the product's locale: identity.locale, its one home (generated).
registerLocaleData(LOCALE_DATA, PRODUCT_CONFIG.identity.locale);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
    provideRouter(routes, withComponentInputBinding()),
    // The session of an earlier visit is back before the first navigation, so the guards see it.
    provideAppInitializer(() => inject(SessionService).restore()),
    // XHR, not the default fetch backend: fetch cannot report how much of a photo has been sent
    // (it throws on `reportUploadProgress`, so no photo would leave the browser at all).
    // The mocks answer in place of the API, the innermost interceptor, in the `mock` configuration only (its environment adds them).
    provideHttpClient(
      withXhr(),
      withInterceptors([...APP_INTERCEPTORS, ...environment.extraInterceptors])
    ),
    providePrimeNG({
      license: PRIMEUI_LICENSE,
      theme: {
        preset: AppPreset,
        options: {
          darkModeSelector: '.dark',
          cssLayer: { name: 'primeng', order: 'theme, base, primeng' },
        },
      },
      // Every overlay (a select's list, a popover, a menu) lies over the page, never inside a photo
      // page's scrim (DEF-DS-05); every field and button is one control high (DEF-DS-01).
      overlayAppendTo: 'body',
      pt: CONTROL_PASS_THROUGH,
      // The names a calendar shows — weekdays and months — in the product's language, Monday first.
      translation: buildCalendarTranslation(PRODUCT_CONFIG.identity.locale),
    }),
    MessageService,
  ],
};
