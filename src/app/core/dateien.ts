/** Regeln und Hilfen für die Seite „Dateien“, wie in schnittstelle.md des Backends. */

import { Ordner } from './models';

/** Endung und Dateityp von allem, was sich hochladen lässt. */
export const DATEITYPEN: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
};

/** Diese zeigt der Browser an, alles andere wird heruntergeladen. */
const ANSEHBAR = ['pdf', 'jpg', 'jpeg', 'png', 'webp'].map((e) => DATEITYPEN[e]);
export const istAnsehbar = (dateityp: string): boolean => ANSEHBAR.includes(dateityp);

/** Für die Dateiauswahl. */
export const ERLAUBTE_ENDUNGEN = Object.keys(DATEITYPEN)
  .map((e) => '.' + e)
  .join(',');

const MAX_BYTES = 10 * 1024 * 1024;

/** „Antrag.pdf“ wird zu „Antrag“ und „.pdf“. */
export function teileName(name: string): [string, string] {
  const punkt = name.lastIndexOf('.');
  return punkt > 0 ? [name.slice(0, punkt), name.slice(punkt)] : [name, ''];
}

export const dateityp = (name: string): string | undefined =>
  DATEITYPEN[teileName(name)[1].slice(1).toLowerCase()];

/** Die Fehlermeldung zur gewählten Datei oder '', wenn sie passt. */
export function pruefeDatei({ name, size }: File): string {
  // Den Typ kennt der Browser nicht immer, da zählt die Endung.
  if (!dateityp(name)) {
    return 'Erlaubt sind PDF, Fotos, Word, Excel, PowerPoint und OpenDocument';
  }
  return size > MAX_BYTES ? 'Die Datei ist größer als 10 MB' : '';
}

export function formatGroesse(byte: number): string {
  if (byte < 1024 * 1024) return `${Math.max(1, Math.round(byte / 1024))} KB`;
  return `${(byte / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

/** Der Weg von ganz oben bis zum Ordner, leer für ganz oben. */
export function wegZu(ordner: Ordner[], id: string): Ordner[] {
  const gefunden = ordner.find((o) => o.id === id);
  return gefunden ? [...wegZu(ordner, gefunden.oberordnerId), gefunden] : [];
}

/** Alle Ordner so, dass jeder unter seinem Oberordner steht. Die Tiefe beginnt bei 1. */
export function baum(ordner: Ordner[], oben = '', tiefe = 1): { ordner: Ordner; tiefe: number }[] {
  return ordner
    .filter((o) => o.oberordnerId === oben)
    .flatMap((o) => [{ ordner: o, tiefe }, ...baum(ordner, o.id, tiefe + 1)]);
}

/** Der Ordner selbst und alle darunter. */
export const mitUnterordnern = (ordner: Ordner[], id: string): Set<string> =>
  new Set([id, ...baum(ordner, id).map((e) => e.ordner.id)]);

/** In die Akte kommen PDF, Fotos und Word, alles andere nur unter „Dateien“. */
const AKTE_ENDUNGEN = /\.(pdf|jpe?g|png|webp|hei[cf]|docx?)$/i;

/** Für die Dateiauswahl in der Akte. */
export const DOKUMENT_DATEIEN = 'application/pdf,image/*,.heic,.heif,.doc,.docx';

/** Die Fehlermeldung zur gewählten Datei oder '', wenn sie in die Akte darf. */
export function pruefeDokument({ name, size }: File): string {
  if (!AKTE_ENDUNGEN.test(name)) return 'Nur PDF, Foto oder Word möglich';
  return size > MAX_BYTES ? 'Die Datei ist größer als 10 MB' : '';
}

/** Word zeigt der Browser nicht an, es wird heruntergeladen. */
export const istWord = (name: string): boolean => /\.docx?$/i.test(name);
