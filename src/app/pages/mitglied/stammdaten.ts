import { pruefeKontakt } from '../../core/kontakte';
import { Detail, KontaktArt, Stammdaten } from '../../core/models';

/**
 * Die Felder der Karte „Stammdaten“, gleich für Anzeige und Bearbeiten. Was man zum Anrufen und
 * Schreiben braucht, steht oben.
 */
export function stammdatenFelder(d: Detail): { name: keyof Stammdaten; label: string }[] {
  return [
    { name: 'mobil', label: 'Mobil' },
    // Diese zwei gibt es nur, wenn sie bei der Anmeldung angegeben wurden.
    ...(d.festnetz ? [{ name: 'festnetz' as const, label: 'Festnetz' }] : []),
    ...(d.arbeit ? [{ name: 'arbeit' as const, label: 'Arbeit' }] : []),
    { name: 'email', label: 'E-Mail' },
    { name: 'adresse', label: 'Adresse' },
    { name: 'sprache', label: 'Sprache' },
    { name: 'titel', label: 'Titel' },
    { name: 'geschlecht', label: 'Geschlecht' },
    { name: 'staatsangehoerigkeit', label: 'Staatsangehörigkeit' },
    { name: 'herkunft', label: 'Herkunft' },
    { name: 'dienstgeber', label: 'Dienstgeber' },
    { name: 'dienstgeberAdresse', label: 'Adresse des Dienstgebers' },
    { name: 'dienstgeberTelefon', label: 'Telefon des Dienstgebers' },
    { name: 'partner', label: d.partnerLabel },
    { name: 'kinder', label: 'Kinder' },
  ];
}

const KONTAKTE: Partial<Record<keyof Stammdaten, KontaktArt>> = {
  mobil: 'Mobil',
  festnetz: 'Festnetz',
  arbeit: 'Arbeit',
  email: 'E-Mail',
  dienstgeberTelefon: 'Arbeit',
};

/**
 * Nummern und E-Mail-Adressen zum Antippen, mehrere sind mit Beistrich getrennt. Was keine Nummer
 * oder Adresse ist, bleibt normaler Text.
 */
export function kontaktTeile(
  name: keyof Stammdaten,
  wert: string,
): { text: string; link: string | null }[] {
  const art = KONTAKTE[name];
  if (!art) return [{ text: wert, link: null }];
  return wert
    .split(',')
    .map((teil) => teil.trim())
    .filter(Boolean)
    .map((text) => ({ text, link: pruefeKontakt(art, text) ? null : adresse(art, text) }));
}

function adresse(art: KontaktArt, text: string): string {
  if (art === 'E-Mail') return `mailto:${text}`;
  // Die Null in „+43 (0)660“ wählt man aus dem Ausland nicht mit.
  return `tel:${text.replace(/^(\+.*)\(0\)/, '$1').replace(/[^+\d]/g, '')}`;
}
