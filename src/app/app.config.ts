import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withRouterConfig,
} from '@angular/router';
import { provideLucideConfig } from '@lucide/angular';
import { routes } from './app.routes';
import { provideMockServices } from './core/mock/mock-services';
import { Seitentitel } from './i18n/seitentitel';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      // Bleibt man nach „Zurück“ doch auf der Seite, stimmt der Verlauf im Browser weiterhin.
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
    ),
    { provide: TitleStrategy, useExisting: Seitentitel },
    provideLucideConfig({ size: 20, strokeWidth: 1.75 }),
    // Später durch provideHttpServices() ersetzen, siehe README.
    provideMockServices(),
  ],
};
