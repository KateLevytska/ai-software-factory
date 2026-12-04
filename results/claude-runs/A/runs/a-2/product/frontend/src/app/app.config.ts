import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localeUk from '@angular/common/locales/uk';
import {
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
  type ApplicationConfig,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { MessageService, ConfirmationService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { PRIMEUI_LICENSE } from '../environments/primeui-license';
import { routes } from './app.routes';
import { apiInterceptor } from './core/api/api.interceptor';
import { SessionStore } from './core/auth/session.store';
import { ProductConfigStore } from './core/config/product-config';
import { UK_TRANSLATION } from './core/ui/primeng-uk';
import { YourChoicePreset } from './core/ui/theme';

registerLocaleData(localeUk);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withFetch(), withInterceptors([apiInterceptor])),
    { provide: LOCALE_ID, useValue: 'uk-UA' },
    providePrimeNG({
      theme: {
        preset: YourChoicePreset,
        options: { darkModeSelector: false, cssLayer: { name: 'primeng', order: 'theme, base, primeng' } },
      },
      ripple: false,
      license: PRIMEUI_LICENSE,
      translation: UK_TRANSLATION,
    }),
    MessageService,
    ConfirmationService,
    provideAppInitializer(async () => {
      const config = inject(ProductConfigStore);
      const session = inject(SessionStore);
      await Promise.all([config.load(), session.restore()]);
    }),
  ],
};
