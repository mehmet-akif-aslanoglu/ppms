/**
 * Ersetzt src/app/i18n/saetze.ts in der Website, damit die Sätze der Mitgliederverwaltung nicht
 * mitgeliefert werden.
 */
export const SAETZE = {
  minuten: { de: '{n} Min.', tr: '{n} dk' },
  emailOeffnen: {
    de: 'Bitte E-Mail an {an} öffnen und den Termin bestätigen, sonst gilt er nicht. Der Link gilt 2 Stunden.',
    tr: '{an} adresine gönderilen e-postayı açıp randevuyu onaylayın, aksi halde randevu geçerli olmaz. Bağlantı 2 saat geçerlidir.',
  },
  // Diese zwei nennt shared/pruefungen.ts, die Website zeigt sie nie.
  nichtNach: {
    de: 'Das Datum darf nicht nach dem {datum} liegen',
    tr: 'Tarih {datum} tarihinden sonra olamaz',
  },
  hoechstensOffen: { de: 'Es sind nur noch {betrag} offen', tr: 'Yalnızca {betrag} açık kaldı' },
} as const;

export type Sprache = 'de' | 'tr';
export type SatzName = keyof typeof SAETZE;
export type Werte = Record<string, string | number>;

export const bildeSatz = (name: SatzName, sprache: Sprache, werte: Werte): string =>
  SAETZE[name][sprache].replace(/\{(\w+)\}/g, (_, platz: string) => String(werte[platz] ?? ''));
