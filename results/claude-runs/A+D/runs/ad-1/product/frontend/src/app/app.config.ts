import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { PRIMEUI_LICENSE } from '@env/primeui-license';
import { LOCALE_DATA } from '@core/config/locale.config';
import { PRIMENG_TRANSLATION } from '@core/config/primeng-translation.config';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { APP_INTERCEPTORS } from '@core/http/app-interceptors';
import { AppPreset } from '@core/theme/app-preset';
import { CONTROL_PASS_THROUGH } from '@core/theme/control-pass-through';
import { routes } from './app.routes';

// Dates, numbers and plurals in the product's locale: identity.locale, its one home (generated).
registerLocaleData(LOCALE_DATA, PRODUCT_CONFIG.identity.locale);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([...APP_INTERCEPTORS])),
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
      translation: PRIMENG_TRANSLATION,
      pt: CONTROL_PASS_THROUGH,
    }),
    MessageService,
    ConfirmationService,
  ],
};
