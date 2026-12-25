import { KontaktArt } from './models';

/** Was als Telefonnummer und E-Mail durchgeht, wie am Server in kontakte.py. */
const TELEFON: KontaktArt[] = ['Mobil', 'Festnetz', 'Arbeit'];

function passt(art: KontaktArt, wert: string): boolean {
  if (TELEFON.includes(art)) {
    const ziffern = wert.replace(/[^0-9]/g, '').length;
    return /^\+?[0-9 ()/.-]+$/.test(wert) && ziffern >= 5 && ziffern <= 15;
  }
  return art !== 'E-Mail' || /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(wert);
}

/**
 * Die Fehlermeldung oder null. Mehrere sind mit Beistrich getrennt, jeder Teil muss passen, leer ist
 * erlaubt. Die Sprache ist freier Text.
 */
export function pruefeKontakt(art: KontaktArt, text: string): string | null {
  const teile = text
    .split(',')
    .map((teil) => teil.trim())
    .filter(Boolean);
  if (teile.every((teil) => passt(art, teil))) return null;
  return art === 'E-Mail'
    ? 'Bitte eine E-Mail-Adresse eingeben, z. B. name@example.com'
    : 'Bitte eine Telefonnummer mit 5 bis 15 Ziffern eingeben, z. B. +43 660 000 00 00';
}
