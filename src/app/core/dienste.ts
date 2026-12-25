import { EnvironmentProviders, Provider } from '@angular/core';
import { provideMockServices } from './mock/mock-services';

/** Wer die Daten liefert. In der Demo sind das die Beispieldaten, mit Backend gilt dienste.backend.ts. */
export const provideDienste = (): (Provider | EnvironmentProviders)[] => [provideMockServices()];
