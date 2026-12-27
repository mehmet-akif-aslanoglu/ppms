import { EnvironmentProviders, Provider } from '@angular/core';
import { provideHttpDienste } from './http/http-services';

/** Ersetzt dienste.ts im Build „backend“: Alles kommt vom Server, ohne Beispieldaten. */
export const provideDienste = (): (Provider | EnvironmentProviders)[] => [provideHttpDienste()];
