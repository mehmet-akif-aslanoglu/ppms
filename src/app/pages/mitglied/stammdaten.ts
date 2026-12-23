import { Detail, Stammdaten } from '../../core/models';

/** Die Felder der Karte „Stammdaten“, gleich für Anzeige und Bearbeiten. */
export function stammdatenFelder(d: Detail): { name: keyof Stammdaten; label: string }[] {
  return [
    { name: 'adresse', label: 'Adresse' },
    { name: 'mobil', label: 'Mobil' },
    // Diese zwei gibt es nur, wenn sie bei der Anmeldung angegeben wurden.
    ...(d.festnetz ? [{ name: 'festnetz' as const, label: 'Festnetz' }] : []),
    ...(d.arbeit ? [{ name: 'arbeit' as const, label: 'Arbeit' }] : []),
    { name: 'email', label: 'E-Mail' },
    { name: 'sprache', label: 'Sprache' },
    { name: 'arbeitgeber', label: 'Arbeitgeber' },
    { name: 'partner', label: d.partnerLabel },
    { name: 'kinder', label: 'Kinder' },
  ];
}
