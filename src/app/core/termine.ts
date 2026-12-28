import { einJahrSpaeter, formatDatum, liegtZwischen, parseDatum, sortierwert } from './datum';
import { heute, jetzt } from './heute';
import { Berater, Sperre, Tagesplan, Termin } from './models';

/** Regeln für Termine: Öffnungszeiten, Dienstplan und freie Zeiten. Uhrzeiten haben das Format HH:MM. */

interface Oeffnungszeit {
  von: string;
  bis: string;
}

const DI_BIS_FR: Oeffnungszeit = { von: '09:00', bis: '13:00' };
const SAMSTAG: Oeffnungszeit = { von: '10:00', bis: '15:00' };
/** Nach Wochentag ab Sonntag wie bei getDay(). In dieser Zeit dürfen Kund:innen selbst buchen. */
const OEFFNUNGSZEITEN = [null, null, DI_BIS_FR, DI_BIS_FR, DI_BIS_FR, DI_BIS_FR, SAMSTAG];

/** Die weiteste Zeit für Termine, an jedem Wochentag. Außerhalb der Öffnungszeit nur durch Mitarbeiter:innen. */
export const OEFFNET = '08:00';
export const SCHLIESST = '17:00';
/** Termine beginnen im Viertelstunden- oder im 10-Minuten-Takt, damit 20 und 40 Minuten ohne Lücke passen. */
const istAnfang = (minute: number): boolean => minute % 10 === 0 || minute % 15 === 0;
/** Mögliche Längen in Minuten. */
export const DAUERN = [15, 20, 25, 30, 40, 45, 50, 60, 90, 120];

export function minuten(uhrzeit: string): number {
  const [stunde, minute] = uhrzeit.split(':').map(Number);
  return stunde * 60 + minute;
}

export const uhrzeit = (minuten: number): string =>
  `${String(Math.floor(minuten / 60)).padStart(2, '0')}:${String(minuten % 60).padStart(2, '0')}`;

type Zeitspanne = Pick<Termin, 'von' | 'dauer'>;

export const endeVon = (t: Zeitspanne): string => uhrzeit(minuten(t.von) + t.dauer);

/** Direkt aufeinanderfolgende Termine überschneiden sich nicht. */
export const ueberschneidenSich = (a: Zeitspanne, b: Zeitspanne): boolean =>
  minuten(a.von) < minuten(b.von) + b.dauer && minuten(b.von) < minuten(a.von) + a.dauer;

type Bedarf = Zeitspanne & Pick<Termin, 'beraterId'>;

type Plan = Pick<Tagesplan, 'anwesend' | 'rezeptionId' | 'sperren'>;

/** Wer Termine übernehmen kann: die ids aller, die da sind, außer der Person an der Rezeption. */
const beratende = (plan: Plan): string[] =>
  plan.anwesend.map((p) => p.id).filter((id) => id !== plan.rezeptionId);

/**
 * Alle aktiven Personen und dahinter, wer an diesen Tagen noch da war und inzwischen nicht mehr
 * aktiv ist. So gibt es nie „6 von 5 da“.
 */
export function mitAnwesenden(
  aktive: readonly Berater[],
  plaene: Pick<Tagesplan, 'anwesend'>[],
): Berater[] {
  const alle = new Map(aktive.map((p) => [p.id, p]));
  for (const person of plaene.flatMap((p) => p.anwesend)) {
    if (!alle.has(person.id)) alle.set(person.id, person);
  }
  return [...alle.values()];
}

/** Die ganztägige Sperre eines Tages, falls es eine gibt. */
export const ganztags = (plan: Pick<Tagesplan, 'sperren'>): Sperre | undefined =>
  plan.sperren.find((s) => !s.zeit);

const liegtInSperre = (t: Zeitspanne, sperre: Sperre): boolean =>
  !sperre.zeit ||
  ueberschneidenSich(t, {
    von: sperre.zeit.von,
    dauer: minuten(sperre.zeit.bis) - minuten(sperre.zeit.von),
  });

/**
 * Ist für den neuen Termin noch jemand frei? Alle können jede Leistung übernehmen, deshalb zählt nur:
 * Die Zeit ist nicht gesperrt, eine feste Person berät an dem Tag und hat nie zwei Termine zugleich,
 * und es laufen nie mehr Termine als Personen beraten.
 */
export function istFrei(neu: Bedarf, termine: Bedarf[], plan: Plan): boolean {
  if (plan.sperren.some((s) => liegtInSperre(neu, s))) return false;
  const da = beratende(plan);
  if (neu.beraterId && !da.includes(neu.beraterId)) return false;
  const gleichzeitig = termine.filter((t) => ueberschneidenSich(t, neu));
  if (neu.beraterId && gleichzeitig.some((t) => t.beraterId === neu.beraterId)) return false;
  // Am vollsten ist es immer dann, wenn gerade ein Termin beginnt.
  const zeitpunkte = [neu, ...gleichzeitig.filter((t) => t.von > neu.von)].map((t) => t.von);
  return zeitpunkte.every(
    (von) =>
      gleichzeitig.filter((t) => ueberschneidenSich(t, { von, dauer: 1 })).length < da.length,
  );
}

/**
 * Alle Anfangszeiten an einem Tag, zu denen Mitarbeiter:innen den gewünschten Termin noch anlegen
 * können, auch außerhalb der Öffnungszeit.
 */
export function freieZeiten(wunsch: Omit<Bedarf, 'von'>, termine: Bedarf[], plan: Plan): string[] {
  const zeiten: string[] = [];
  for (let m = minuten(OEFFNET); m + wunsch.dauer <= minuten(SCHLIESST); m += 5) {
    const von = uhrzeit(m);
    if (istAnfang(m) && istFrei({ ...wunsch, von }, termine, plan)) zeiten.push(von);
  }
  return zeiten;
}

/** Termine eines Tages, die nicht mehr zum Dienstplan passen, etwa nach einer neuen Sperre. */
export const unpassende = <T extends Bedarf>(termine: T[], plan: Plan): T[] =>
  termine.filter(
    (t) =>
      !istFrei(
        t,
        termine.filter((anderer) => anderer !== t),
        plan,
      ),
  );

export interface Platz<T> {
  termin: T;
  /** Die wievielte von wie vielen Spuren nebeneinander, ab 0 gezählt. */
  spur: number;
  spuren: number;
}

/** Verteilt gleichzeitige Termine auf Spuren. Erwartet die Termine nach Uhrzeit sortiert. */
export function nebeneinander<T extends Zeitspanne>(termine: T[]): Platz<T>[] {
  const fertig: Platz<T>[] = [];
  let gruppe: Platz<T>[] = [];
  let gruppenEnde = 0;
  const abschliessen = () => {
    const spuren = Math.max(0, ...gruppe.map((p) => p.spur + 1));
    fertig.push(...gruppe.map((p) => ({ ...p, spuren })));
    gruppe = [];
  };
  for (const termin of termine) {
    if (minuten(termin.von) >= gruppenEnde) abschliessen();
    const belegt = gruppe.filter((p) => ueberschneidenSich(p.termin, termin)).map((p) => p.spur);
    let spur = 0;
    while (belegt.includes(spur)) spur++;
    gruppe.push({ termin, spur, spuren: 1 });
    gruppenEnde = Math.max(gruppenEnde, minuten(termin.von) + termin.dauer);
  }
  abschliessen();
  return fertig;
}

// ---------- Anwesenheit ----------

/** Ab dem Beginn lässt sich eintragen, ob jemand gekommen ist. */
export const hatBegonnen = (t: Pick<Termin, 'datum' | 'von'>): boolean =>
  sortierwert(t.datum) + t.von <= sortierwert(heute()) + jetzt();

/** Ab so vielen steht ein Hinweis in der Akte und beim Anlegen. Gesperrt wird nur von Hand. */
export const ZU_OFT = 3;

/** Wie oft jemand in den letzten 12 Monaten nicht erschienen ist. */
export const nichtErschienen = (termine: Pick<Termin, 'datum' | 'anwesenheit'>[]): number =>
  termine.filter(
    (t) =>
      t.anwesenheit === 'Nicht erschienen' &&
      sortierwert(einJahrSpaeter(t.datum)) >= sortierwert(heute()),
  ).length;

// ---------- Tage ----------

/** Die Öffnungszeit eines Tages, oder null, wenn an dem Wochentag geschlossen ist. */
export const oeffnungszeit = (datum: string): Oeffnungszeit | null =>
  OEFFNUNGSZEITEN[parseDatum(datum)!.getDay()];

/** Dienstag bis Samstag. Feiertage und Urlaub stehen als Sperren im Dienstplan. */
export const istOeffnungstag = (datum: string): boolean => oeffnungszeit(datum) !== null;

/** Liegt der Termin von Anfang bis Ende in der Öffnungszeit? */
export function inOeffnungszeit(datum: string, t: Zeitspanne): boolean {
  const offen = oeffnungszeit(datum);
  return !!offen && offen.von <= t.von && endeVon(t) <= offen.bis;
}

/** Neue Termine gibt es ab heute und höchstens 1 Jahr voraus. */
export const letzterTermintag = (): string => einJahrSpaeter(heute());
export const terminMoeglich = (datum: string): boolean =>
  liegtZwischen(datum, heute(), letzterTermintag());

export function plusTage(datum: string, tage: number): string {
  const d = parseDatum(datum)!;
  return formatDatum(new Date(d.getFullYear(), d.getMonth(), d.getDate() + tage));
}

/** Der nächste Öffnungstag vor (-1) oder nach (1) dem Datum. */
export function naechsterOeffnungstag(datum: string, richtung: 1 | -1): string {
  let tag = plusTage(datum, richtung);
  while (!istOeffnungstag(tag)) tag = plusTage(tag, richtung);
  return tag;
}

/** Der Tag aus der Adresse, sonst heute. */
export function tagAus(adresse: string | undefined): string {
  const gelesen = parseDatum(adresse ?? '');
  return gelesen ? formatDatum(gelesen) : heute();
}

/** Wie tagAus(). Ist an dem Tag geschlossen, gilt der nächste Öffnungstag. */
export function oeffnungstagAus(adresse: string | undefined): string {
  const tag = tagAus(adresse);
  return istOeffnungstag(tag) ? tag : naechsterOeffnungstag(tag, 1);
}

/** Der Montag der Woche, in der das Datum liegt. */
const montag = (datum: string): string => plusTage(datum, -((parseDatum(datum)!.getDay() + 6) % 7));

/** Montag bis Sonntag der Woche, in der das Datum liegt. */
export const ganzeWoche = (datum: string): string[] =>
  [0, 1, 2, 3, 4, 5, 6].map((tag) => plusTage(montag(datum), tag));

/** Dienstag bis Samstag der Woche, in der das Datum liegt. */
export const oeffnungswoche = (datum: string): string[] =>
  ganzeWoche(datum).filter(istOeffnungstag);

/** Die Tage der Wochenansicht: alle Öffnungstage, Montag und Sonntag nur mit geplantem Termin. */
export const wochentageMitTermin = (
  tage: string[],
  termine: Pick<Termin, 'datum' | 'status'>[],
): string[] =>
  tage.filter(
    (tag) => istOeffnungstag(tag) || termine.some((t) => t.datum === tag && t.status === 'Geplant'),
  );

/** Sechs ganze Wochen ab Montag, die den Monat des Datums enthalten. */
export function monatsraster(datum: string): string[] {
  const start = montag(`01${datum.slice(2)}`);
  return Array.from({ length: 42 }, (_, i) => plusTage(start, i));
}

/** Kalenderwoche nach ISO: Woche 1 ist die Woche mit dem ersten Donnerstag im Jahr. */
export function kalenderwoche(datum: string): number {
  const donnerstag = parseDatum(plusTage(montag(datum), 3))!;
  const tagImJahr = Math.round(
    (Date.UTC(donnerstag.getFullYear(), donnerstag.getMonth(), donnerstag.getDate()) -
      Date.UTC(donnerstag.getFullYear(), 0, 1)) /
      86_400_000,
  );
  return Math.floor(tagImJahr / 7) + 1;
}
