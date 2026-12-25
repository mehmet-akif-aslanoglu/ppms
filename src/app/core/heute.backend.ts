import { formatDatum } from './datum';

/** Ersetzt heute.ts im Build „backend“: das echte Datum und die echte Uhrzeit. */
export const heute = (): string => formatDatum(new Date());
export const jetzt = (): string => new Date().toTimeString().slice(0, 5);
