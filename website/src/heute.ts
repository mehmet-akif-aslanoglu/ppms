/**
 * Ersetzt src/app/core/heute.ts in der Website: Es zählt wie am Server der Tag in Wien, auch wenn
 * jemand von anderswo bucht.
 */
const wien = (format: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat('de-AT', { timeZone: 'Europe/Vienna', ...format }).format(new Date());

export const heute = (): string => wien({ day: '2-digit', month: '2-digit', year: 'numeric' });
export const jetzt = (): string => wien({ hour: '2-digit', minute: '2-digit' });
