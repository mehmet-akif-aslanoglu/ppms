/**
 * Das heutige Datum und die Uhrzeit kommen in der ganzen Anwendung nur von hier.
 *
 * Für die Demo sind beide fest eingestellt. Im echten Betrieb stattdessen:
 *   export const heute = (): string => formatDatum(new Date());
 *   export const jetzt = (): string => new Date().toTimeString().slice(0, 5);
 */
export const heute = (): string => '10.12.2026';
export const jetzt = (): string => '10:30';
