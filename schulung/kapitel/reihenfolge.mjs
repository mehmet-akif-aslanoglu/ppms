/** So folgen die Kapitel im Gesamtvideo aufeinander. */
export const REIHENFOLGE = [
  'willkommen',
  'anmelden',
  'mitglied-suchen',
  'neues-mitglied',
  'beitrag-kassieren',
  'termin-eintragen',
  'termin-aendern',
  'dienstplan',
  'aufgaben',
  'nachrichten',
  'dateien-und-berichte',
];

/** Zum Beispiel „05-termin-eintragen.mp4“. */
export const dateiname = (name) =>
  `${String(REIHENFOLGE.indexOf(name)).padStart(2, '0')}-${name}.mp4`;
