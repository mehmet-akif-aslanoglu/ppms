import { Location } from '@angular/common';
import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  NavigationError,
  PreloadAllModules,
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
  withPreloading,
  withRouterConfig,
} from '@angular/router';
import { provideLucideConfig } from '@lucide/angular';
import { routes } from './app.routes';
import { provideDienste } from './core/dienste';
import { Seitentitel } from './i18n/seitentitel';
import { MeldungService } from './shared/meldung';

/**
 * Nach einem Update haben die Dateien der Seiten neue Namen, ein alter Tab findet sie nicht mehr. Nicht
 * von selbst neu laden: Entwürfe gingen verloren, und fehlt die Datei weiterhin, hörte es nie auf.
 */
function meldeLadefehler(e: NavigationError): void {
  const adresse = inject(Location).prepareExternalUrl(e.url);
  inject(MeldungService).zeige('Diese Seite ließ sich nicht laden.', 'hinweis', {
    text: 'Neu laden',
    tun: () => location.assign(adresse),
  });
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      // Die übrigen Seiten kommen im Hintergrund, dann gibt es beim Klick keine Pause.
      withPreloading(PreloadAllModules),
      withNavigationErrorHandler(meldeLadefehler),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      // Bleibt man nach „Zurück“ doch auf der Seite, stimmt der Verlauf im Browser weiterhin.
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
    ),
    { provide: TitleStrategy, useExisting: Seitentitel },
    provideLucideConfig({ size: 20, strokeWidth: 1.75 }),
    provideDienste(),
  ],
};
