import { EnvironmentProviders, Provider } from '@angular/core';
import { provideHttpDienste } from './http/http-services';

/** Ersetzt dienste.ts im Build „backend“: Alles kommt vom Server. */
export const provideDienste = (): (Provider | EnvironmentProviders)[] => [provideHttpDienste()];
