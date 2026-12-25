import { EnvironmentProviders, Provider } from '@angular/core';
import { provideHttpDienste } from './http/http-services';
import { provideMockServices } from './mock/mock-services';

/** Ersetzt dienste.ts im Build „backend“: Alles außer Nachrichten, Übersicht und Berichten kommt vom Server. */
export const provideDienste = (): (Provider | EnvironmentProviders)[] => [
  provideMockServices(),
  // Muss danach stehen, damit es die Beispiel-Dienste ersetzt.
  provideHttpDienste(),
];
