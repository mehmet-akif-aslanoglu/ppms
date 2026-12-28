/** Hilfen für Datumswerte im Format TT.MM.JJJJ. */

const zweistellig = (n: number): string => String(n).padStart(2, '0');

export const formatDatum = (d: Date): string =>
  `${zweistellig(d.getDate())}.${zweistellig(d.getMonth() + 1)}.${d.getFullYear()}`;

/** Tag, Monat und Jahr, ohne zu prüfen, ob es den Tag gibt. Ein Jahr vor 1900 ist ein Tippfehler. */
function teile(text: string): number[] | null {
  const gefunden =
    /^(\d{1,2})[./\-\s]+(\d{1,2})[./\-\s]+(\d{4})$/.exec(text.trim()) ??
    /^(\d{2})(\d{2})(\d{4})$/.exec(text.trim());
  const zahlen = gefunden?.slice(1).map(Number);
  return zahlen && zahlen[2] >= 1900 ? zahlen : null;
}

/**
 * Versteht auch „1.3.1980“, „1/3/1980“, „01-03-1980“ und „01031980“. Gibt null zurück, wenn es das
 * Datum nicht gibt.
 */
export function parseDatum(text: string): Date | null {
  const zahlen = teile(text);
  if (!zahlen) return null;
  const [tag, monat, jahr] = zahlen;
  const datum = new Date(jahr, monat - 1, tag);
  const gibtEs =
    datum.getFullYear() === jahr && datum.getMonth() === monat - 1 && datum.getDate() === tag;
  return gibtEs ? datum : null;
}

/** Richtig geschrieben, aber den Tag gibt es nicht, z. B. „31.02.1980“. */
export const gibtEsNicht = (text: string): boolean => !!teile(text) && !parseDatum(text);

/**
 * Ergänzt das fehlende Jahr, alles andere bleibt, wie es ist.
 * `naechstes`: Aus „17.12.“ wird der nächste solche Tag ab heute.
 * `vergangenes`: „1.3.80“ und „010380“ bekommen das jüngste Jahr, das nicht in der Zukunft liegt.
 */
export function ergaenzeJahr(
  text: string,
  art: 'naechstes' | 'vergangenes',
  heute: string,
): string {
  const sauber = text.trim();
  const diesesJahr = jahrVon(heute);
  const tagIn = (tag: string, monat: string, jahr: number): string | null => {
    const datum = parseDatum(`${tag}.${monat}.${jahr}`);
    return datum && formatDatum(datum);
  };
  if (art === 'naechstes') {
    const [, tag, monat] = /^(\d{1,2})[./\-\s]+(\d{1,2})[./\-]?$/.exec(sauber) ?? [];
    if (!tag) return text;
    // Der 29.02. kommt spätestens nach acht Jahren wieder.
    for (let jahr = diesesJahr; jahr <= diesesJahr + 8; jahr++) {
      const datum = tagIn(tag, monat, jahr);
      if (datum && sortierwert(datum) >= sortierwert(heute)) return datum;
    }
    return text;
  }
  const [, tag, monat, kurz] =
    /^(\d{1,2})[./\-\s]+(\d{1,2})[./\-\s]+(\d{2})$/.exec(sauber) ??
    /^(\d{2})(\d{2})(\d{2})$/.exec(sauber) ??
    [];
  if (!tag) return text;
  const jahrhundert = diesesJahr - (diesesJahr % 100);
  const datum = tagIn(tag, monat, jahrhundert + Number(kurz));
  if (datum && sortierwert(datum) <= sortierwert(heute)) return datum;
  return tagIn(tag, monat, jahrhundert - 100 + Number(kurz)) ?? text;
}

/** Setzt beim Tippen die Punkte: Nach zwei Ziffern geht es mit dem Monat weiter, dann mit dem Jahr. */
export const punkteBeimTippen = (text: string): string =>
  text
    .trimStart()
    // Auch „/“, „-“ und Leerzeichen. Wer den Punkt selbst tippt, hat ihn sonst doppelt.
    .replace(/[./\-\s]+/g, '.')
    .replace(/^(\d{2})(?!\.)/, '$1.')
    .replace(/^(\d{1,2}\.\d{2})(?!\.)/, '$1.')
    // Beim Einfügen kommt oft ein Leerzeichen am Ende mit.
    .replace(/(\d{4})\.$/, '$1');

export const jahrVon = (datum: string): number => Number(datum.slice(-4));

/** Macht Datumswerte vergleichbar: „03.12.2026“ wird zu „20261204“. */
export const sortierwert = (datum: string): string => datum.split('.').reverse().join('');

export const liegtZwischen = (datum: string, von: string, bis: string): boolean =>
  sortierwert(datum) >= sortierwert(von) && sortierwert(datum) <= sortierwert(bis);

/** Derselbe Tag im nächsten Jahr, nach dem 29.02. der 28.02. Der Server rechnet genauso. */
export function einJahrSpaeter(datum: string): string {
  const spaeter = datum.slice(0, 6) + (jahrVon(datum) + 1);
  return parseDatum(spaeter) ? spaeter : spaeter.replace('29.02.', '28.02.');
}

/** Volle Jahre zwischen zwei Tagen, für Alter und Mitgliedsdauer. */
export function volleJahre(von: string, bis: string): number {
  const jahre = jahrVon(bis) - jahrVon(von);
  const jahrestagWarSchon = sortierwert(bis).slice(4) >= sortierwert(von).slice(4);
  return jahrestagWarSchon ? jahre : jahre - 1;
}
