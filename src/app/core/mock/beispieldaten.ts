/**
 * Alles erfunden, auch Namen, Mitgliedsnummern und Adressen. Die Prüfziffer jeder SVN ist absichtlich falsch,
 * damit sie zu keiner echten Person gehören kann. Hier nie echte Mitgliederdaten eintragen.
 * Diese Datei wird nur von den Mock-Services gelesen, nie von Komponenten.
 */
import { beitragFuer } from '../beitraege';
import { formatDatum, jahrVon, parseDatum, sortierwert } from '../datum';
import {
  Art,
  Beratung,
  Detail,
  MarkStatus,
  Member,
  MemberStatus,
  PAY_METHODS,
  Payment,
  SOURCES,
  Sperreintrag,
  Topic,
} from '../models';
import { BERATER } from './beispielpersonen';

const YEARS = [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
/** Ein Beispiel für die Sperrliste. */
const GESPERRT = 204127;
const SPERRE: Sperreintrag = {
  id: 's1',
  datum: '20.11.2026',
  autor: 'Kerem Öztepe',
  text: 'Erfundenes Beispiel: hat mehrmals ohne Absage gefehlt.',
  aufgehobenAm: '',
  aufgehobenVon: '',
};
export const TOTAL_MEMBERS = 8742;

type Row = [number, number, string, string, string, string, string, string, string, MemberStatus];
// prettier-ignore
const ROWS: Row[] = [
  [2026, 208641, "Nalan", "Kırdal", "23.05.1974", "2744", "1220", "Wien", "VVVB", "Aktiv"],
  [2026, 208417, "Tolga", "Alsu", "11.09.1986", "6180", "1050", "Wien", "VVVB", "Aktiv"],
  [2026, 208093, "Pınar", "Günalp", "04.02.1981", "9353", "1100", "Wien", "VVVO", "Aktiv"],
  [2025, 207538, "Seda", "Kırdal", "27.08.1993", "3879", "1200", "Wien", "VVBO", "Aktiv"],
  [2025, 207312, "Onur", "Pekol", "15.01.1990", "5412", "1160", "Wien", "VVBT", "Aktiv"],
  [2025, 207286, "Koray", "Kırsoy", "06.12.1967", "7269", "1210", "Wien", "VVBB", "Aktiv"],
  [2025, 206845, "Melis", "Toğay", "19.03.1987", "4591", "1120", "Wien", "VVBO", "Aktiv"],
  [2024, 206327, "Cenk", "Selvi", "30.07.1972", "8130", "1030", "Wien", "VBBB", "Aktiv"],
  [2024, 206118, "Esra", "Kırdemir", "08.10.1982", "6923", "1110", "Wien", "VBBO", "Aktiv"],
  [2024, 205764, "Ceyda", "Elmas", "21.06.1995", "3485", "1150", "Wien", "VBOB", "Aktiv"],
  [2023, 205209, "Volkan", "Akdal", "13.11.1964", "5672", "1230", "Wien", "BBBB", "Aktiv"],
  [2023, 204871, "Buse", "Gökşen", "02.03.1983", "9811", "1200", "Wien", "BOBO", "Aktiv"],
  [2022, 204356, "Ufuk", "Özbahar", "25.09.1958", "2367", "1140", "Wien", "BBBO", "Passiv"],
  [2022, 204127, "Gizem", "Kırdal", "16.12.1991", "8750", "1100", "Wien", "BBOB", "Aktiv"],
  [2022, 203682, "Handan", "Nehir", "09.04.1975", "4191", "1160", "Wien", "BBBB", "Aktiv"],
  [2021, 203294, "Tamer", "Çığır", "28.10.1986", "7530", "1210", "Wien", "BBOB", "Aktiv"],
  [2021, 203015, "Levent", "Kırsoy", "07.02.1977", "3289", "1020", "Wien", "BBBB", "Aktiv"],
  [2021, 202748, "Ebru", "Şenova", "12.08.1992", "6943", "1220", "Wien", "OBBB", "Aktiv"],
  [2020, 202163, "İsmail", "Arıkol", "24.05.1956", "5829", "1170", "Wien", "BOOO", "Passiv"],
  [2020, 201926, "Nermin", "Kırdal", "", "", "1100", "Wien", "BBOO", "Passiv"],
  [2020, 201437, "Yasemin", "Kumsal", "18.06.1979", "8363", "1110", "Wien", "BBBB", "Aktiv"],
  [2019, 200985, "Bora", "Duru", "29.01.1965", "9656", "1150", "Wien", "BBBB", "Aktiv"],
  [2019, 200716, "Erdal", "Kırsoy", "17.06.1962", "4736", "1100", "Wien", "BBBB", "Aktiv"],
  [2019, 200542, "Haluk", "Kırsoy", "05.10.1960", "2514", "2700", "Wiener Neustadt", "BOOO", "Passiv"],
  [2019, 200238, "Filiz", "Çamlı", "14.07.1971", "7844", "1210", "Wien", "BBOB", "Aktiv"],
];

/** Die vier Buchstaben in ROWS stehen für 2023 bis 2026. */
const MARKE: Record<string, MarkStatus> = {
  B: 'bezahlt',
  T: 'teilweise',
  O: 'offen',
  V: 'vor-eintritt',
};

const svnFrom = (prefix: string, geb: string) => {
  const [d, m, y] = geb.split('.');
  return `${prefix} ${d}${m}${y.slice(2)}`;
};
const pad = (n: number) => String(n).padStart(2, '0');

export const initialMembers: Member[] = ROWS.map(
  ([year, num, vorname, nachname, geburt, pre, plz, ort, m4, status]) => {
    const marks: Record<number, MarkStatus> = {};
    for (const y of YEARS) {
      if (y < year) marks[y] = 'vor-eintritt';
      else if (y < 2023) marks[y] = num === 200716 && y === 2020 ? 'offen' : 'bezahlt';
      else {
        const c = m4[y - 2023];
        marks[y] = MARKE[c];
      }
    }
    const seit =
      num === 200716 ? '21.05.2019' : `${pad((num % 27) + 1)}.${pad((num % 11) + 1)}.${year}`;
    // Ohne Geburtsdatum gibt es auch keine SVN.
    const svn = geburt ? svnFrom(pre, geburt) : '';
    return { year, num, vorname, nachname, geburt, svn, plz, ort, marks, status, seit };
  },
);

// prettier-ignore
const musterakte: Detail = {
  beratungen: [
    { id: "b1", datum: "03.12.2026", topic: "Pension", art: "Formular ausfüllen", note: "Antrag auf Alterspension, Unterlagen fehlen noch", berater: "Taner Kumsal", status: "In Bearbeitung", attachment: true },
    { id: "b2", datum: "12.11.2026", topic: "Sozialrecht", art: "Weiterverfolgung", note: "Antrag auf Rezeptgebührenbefreiung, Bescheid abwarten", berater: "Selin Arıkol", status: "In Bearbeitung", attachment: false },
    { id: "b3", datum: "16.09.2026", topic: "Mietrecht", art: "Schreiben verfassen", note: "Schreiben an die Hausverwaltung wegen der Heizung", berater: "Nazlı Şenova", status: "Abgeschlossen", attachment: true },
    { id: "b4", datum: "22.04.2026", topic: "Steuerausgleich", art: "Formular ausfüllen", note: "Arbeitnehmerveranlagung 2025 eingereicht", berater: "Defne Duru", status: "Abgeschlossen", attachment: true },
    { id: "b5", datum: "20.10.2025", topic: "Konsumentenschutz", art: "Gegenäußerung", note: "Rechnung eines Online-Shops bestritten", berater: "Nazlı Şenova", status: "Abgeschlossen", attachment: false },
    { id: "b6", datum: "08.05.2025", topic: "Steuerausgleich", art: "Formular ausfüllen", note: "Arbeitnehmerveranlagung 2024 eingereicht", berater: "Kerem Öztepe", status: "Abgeschlossen", attachment: false },
  ],
  payments: [
    { jahr: 2026, datum: "24.02.2026", betrag: 59, art: "Bar" },
    { jahr: 2025, datum: "11.02.2025", betrag: 20, art: "Bar" },
    { jahr: 2024, datum: "05.03.2024", betrag: 20, art: "Überweisung" },
    { jahr: 2023, datum: "27.02.2023", betrag: 20, art: "Bar" },
    { jahr: 2022, datum: "16.03.2022", betrag: 20, art: "Bankomatkarte" },
    { jahr: 2021, datum: "13.04.2021", betrag: 20, art: "Bar" },
    { jahr: 2019, datum: "21.05.2019", betrag: 20, art: "Bar" },
  ],
  notes: [
    { id: "n1", datum: "03.12.2026", autor: "Taner Kumsal", text: "Fehlende Unterlagen werden beim nächsten Termin mitgebracht." },
    { id: "n2", datum: "12.11.2026", autor: "Selin Arıkol", text: "Termine am liebsten am Vormittag, Gespräche auf Türkisch." },
    { id: "n3", datum: "22.04.2026", autor: "Defne Duru", text: "Unterlagen für 2025 vollständig, Bescheid abwarten." },
  ],
  docs: [
    { name: "Mitgliedsantrag_2019.pdf", datum: "21.05.2019" },
    { name: "Vollmacht_Pension.pdf", datum: "03.12.2026" },
  ],
  sperrliste: [],
  survey: "Familie",
  titel: '',
  geschlecht: '',
  staatsangehoerigkeit: '',
  herkunft: '',
  adresse: "Beispielgasse 12/4/18, 1100 Wien",
  mobil: "+43 660 000 11 22",
  festnetz: "",
  arbeit: "",
  email: "e.kirsoy@example.com",
  sprache: "Türkisch, Deutsch",
  dienstgeber: "Gebäudeservice Beispiel GmbH",
  dienstgeberAdresse: "Mustergasse 5, 1120 Wien",
  dienstgeberTelefon: "+43 1 000 00 00",
  partnerLabel: "Ehefrau",
  partner: "Neşe Kırsoy",
  kinder: "2",
  angelegtVon: "Taner Kumsal",
  datenPruefen: false,
};

type Vorlage = [Topic, Art, string];
// prettier-ignore
const NOTES_POOL: Vorlage[] = [
  ["Steuerausgleich", "Formular ausfüllen", "Arbeitnehmerveranlagung 2025 eingereicht"],
  ["Arbeitsrecht", "Schreiben verfassen", "Offene Überstunden beim Arbeitgeber eingefordert"],
  ["Mietrecht", "Weiterverfolgung", "Mietzinsüberprüfung bei der Schlichtungsstelle"],
  ["Sozialrecht", "Formular ausfüllen", "Antrag auf Familienbeihilfe gestellt"],
  ["Pension", "Sonstige Beratung", "Pensionskonto gemeinsam durchgesehen"],
  ["Konsumentenschutz", "Gegenäußerung", "Handyvertrag, Mahnspesen bestritten"],
  ["Sonstiges", "Sonstige Beratung", "Fragen zur Wohnbeihilfe beantwortet"],
];
/** Vorlagen für ältere Beratungen, damit „Alle anzeigen“ wirklich alle zeigt. */
// prettier-ignore
const AELTERE_POOL: Vorlage[] = [
  ["Arbeitsrecht", "Sonstige Beratung", "Neuen Dienstvertrag gemeinsam durchgelesen"],
  ["Sozialrecht", "Weiterverfolgung", "Rückfrage zur Rezeptgebührenbefreiung geklärt"],
  ["Mietrecht", "Schreiben verfassen", "Mängel in der Wohnung an die Hausverwaltung gemeldet"],
  ["Steuerausgleich", "Formular ausfüllen", "Arbeitnehmerveranlagung 2025 eingereicht"],
  ["Pension", "Weiterverfolgung", "Versicherungszeiten aus der Türkei nachgereicht"],
  ["Konsumentenschutz", "Schreiben verfassen", "Rücktritt vom Stromvertrag verschickt"],
  ["Sonstiges", "Formular ausfüllen", "Formular für die Bezirksbehörde ausgefüllt"],
  ["Arbeitsrecht", "Schreiben verfassen", "Ersatz für offenen Urlaub beim Arbeitgeber eingefordert"],
  ["Mietrecht", "Gegenäußerung", "Mieterhöhung schriftlich widersprochen"],
];
// prettier-ignore
const STREETS = ["Mustergasse", "Beispielstraße", "Probegasse", "Musterallee", "Beispielweg", "Demogasse", "Lange Beispielstraße"];
// prettier-ignore
const EMPLOYERS = ["Muster Bau GmbH", "Beispiel Handel GmbH", "Reinigung Muster GmbH", "Bäckerei Beispiel", "Café Muster", "Beispiel Logistik GmbH", "Selbstständig"];
const MONTHS = ['02', '03', '04', '05'];

/** Veranlagt wird immer das Vorjahr, daher passt sich die Jahreszahl im Text dem Datum an. */
const mitJahr = (note: string, datum: string) => note.replace('2025', String(jahrVon(datum) - 1));

/** Erfindet ältere Beratungen, gleichmäßig verteilt zwischen dem Eintritt und der ältesten vorhandenen. */
function aeltereBeratungen(m: Member, vorhanden: Beratung[], anzahl: number): Beratung[] {
  const ende = parseDatum(vorhanden.at(-1)!.datum)!.getTime();
  const schritt = (ende - parseDatum(m.seit)!.getTime()) / (anzahl + 1);
  return Array.from({ length: anzahl }, (_, i) => {
    const datum = formatDatum(new Date(ende - schritt * (i + 1)));
    const [topic, art, note] = AELTERE_POOL[(m.num + i) % AELTERE_POOL.length];
    return {
      id: `a${m.num}-${i}`,
      datum,
      topic,
      art,
      note: mitJahr(note, datum),
      berater: BERATER[(m.num + i * 2) % BERATER.length],
      status: 'Abgeschlossen',
      attachment: (m.num + i) % 4 === 0,
    };
  });
}

export function generateDetail(m: Member): Detail {
  if (m.num === 200716) {
    const detail = structuredClone(musterakte);
    detail.beratungen.push(...aeltereBeratungen(m, detail.beratungen, 17));
    return detail;
  }
  const s = m.num;
  const beratungen: Beratung[] = Array.from({ length: (s % 4) + 1 }, (_, i) => {
    const [topic, art, note] = NOTES_POOL[(s + i * 3) % NOTES_POOL.length];
    const tag = pad(((s + i * 7) % 27) + 1);
    const monat = pad(Math.max(11 - i * 3, 1));
    const erfunden = `${tag}.${monat}.${Math.max(m.year, 2026 - i)}`;
    // Niemand wird vor dem Eintritt beraten.
    const datum = sortierwert(erfunden) < sortierwert(m.seit) ? m.seit : erfunden;
    return {
      id: `g${s}-${i}`,
      datum,
      topic,
      art,
      note: mitJahr(note, datum),
      berater: BERATER[(s + i) % BERATER.length],
      status: i === 0 && s % 2 === 0 ? 'In Bearbeitung' : 'Abgeschlossen',
      attachment: (s + i) % 3 === 0,
    };
  });
  beratungen.push(...aeltereBeratungen(m, beratungen, s % 3));

  const payments: Payment[] = YEARS.filter(
    (y) => m.marks[y] === 'bezahlt' || m.marks[y] === 'teilweise',
  )
    .reverse()
    .map((y, i) => ({
      jahr: y,
      // Der erste Beitrag wird beim Eintritt bezahlt.
      datum: y === m.year ? m.seit : `${pad(((s + y) % 26) + 1)}.${MONTHS[(s + y) % 4]}.${y}`,
      // Bei „teilweise“ ist erst die Hälfte da. Vor 2026 ist der Beitrag nicht bekannt.
      betrag: m.marks[y] === 'teilweise' ? 30 : (beitragFuer(y) ?? 20),
      art: PAY_METHODS[(s + i) % 5 === 0 ? 1 : (s + i) % 4 === 0 ? 2 : 0],
    }));

  const emailName = m.nachname
    .toLocaleLowerCase('tr')
    .replaceAll('ı', 'i')
    .normalize('NFD')
    .replace(/[^a-z]/g, '');
  const emailInitiale = m.vorname
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[^a-z]/g, '')
    .charAt(0);

  return {
    beratungen,
    payments,
    notes: [
      {
        id: 'n1',
        datum: beratungen[0].datum,
        autor: beratungen[0].berater,
        text: 'Unterlagen vollständig, Rückmeldung telefonisch vereinbart.',
      },
    ],
    docs: [{ name: `Mitgliedsantrag_${m.year}.pdf`, datum: m.seit }],
    sperrliste: m.num === GESPERRT ? [SPERRE] : [],
    survey: SOURCES[s % SOURCES.length],
    titel: '',
    geschlecht: '',
    staatsangehoerigkeit: '',
    herkunft: '',
    adresse: `${STREETS[s % STREETS.length]} ${(s % 140) + 1}/${(s % 9) + 1}, ${m.plz} ${m.ort}`,
    mobil: `+43 660 000 ${pad(s % 100)} ${pad(s % 97)}`,
    festnetz: '',
    arbeit: '',
    email: `${emailInitiale}.${emailName}@example.com`,
    sprache: 'Türkisch, Deutsch',
    dienstgeber: EMPLOYERS[s % EMPLOYERS.length],
    dienstgeberAdresse: '',
    dienstgeberTelefon: '',
    partnerLabel: 'Partner:in',
    partner: '',
    kinder: String(s % 4),
    angelegtVon: BERATER[s % BERATER.length],
    datenPruefen: !m.geburt,
  };
}

// ---------- Zahlen für die Übersicht (alle Mitglieder, nicht nur die 25 Beispiele), ebenfalls erfunden ----------

/** Vorjahreswerte, aus denen „+7 %“, „36 weniger“ und „+5 %“ entstehen. */
export const VORJAHR = { beitraege: 17700, neue: 583, beratungen: 2003 };

export const COUNSELLOR_CHART: { name: string; values: number[] }[] = [
  { name: 'Defne Duru', values: [212, 88, 104, 70, 52, 24, 28] },
  { name: 'Taner Kumsal', values: [134, 168, 66, 74, 32, 16, 20] },
  { name: 'Nazlı Şenova', values: [86, 44, 62, 112, 80, 20, 18] },
  { name: 'Kerem Öztepe', values: [102, 58, 70, 38, 30, 18, 24] },
  { name: 'Selin Arıkol', values: [58, 30, 76, 22, 34, 12, 16] },
];
export const ART_COUNTS: [Art, number][] = [
  ['Formular ausfüllen', 1172],
  ['Schreiben verfassen', 438],
  ['Weiterverfolgung', 251],
  ['Sonstige Beratung', 149],
  ['Gegenäußerung', 88],
];
/** Nur die Anzahl, die Prozent rechnet die Übersicht selbst aus. */
export const SOURCE_COUNTS: [string, number][] = [
  ['Familie', 2535],
  ['Freundeskreis', 2186],
  ['Arbeitskolleg:innen', 1748],
  ['Social Media', 1224],
  ['Internet', 699],
  ['Sonstiges', 350],
];
/** Name, Beiträge in Euro, Anmeldungen. */
export const PERIODS: [string, number, number][] = [
  ['Heute', 80, 3],
  ['Diese Woche', 340, 9],
  ['Dezember', 960, 19],
  ['November', 1980, 36],
  ['2026', 18940, 547],
  ['Gesamt', 108660, 8742],
];
