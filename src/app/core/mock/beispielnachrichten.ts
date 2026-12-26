/** Erfundene Nachrichten, passend zu den Beispielterminen und zum festen Datum in heute.ts. */
import { NeueNachricht, Unterhaltung, memberKey } from '../models';
import { VERWEIS } from '../nachrichten';
import { initialMembers } from './beispieldaten';
import { BERATER, personId } from './beispielpersonen';

export interface MockNachricht extends NeueNachricht {
  id: string;
  vonId: string;
  datum: string;
  zeit: string;
}

export interface MockUnterhaltung extends Pick<
  Unterhaltung,
  'id' | 'art' | 'name' | 'angelegtVonId'
> {
  personenIds: string[];
  nachrichten: MockNachricht[];
  /** Je Person die letzte Nachricht, die sie gelesen hat. */
  gelesen: Readonly<Record<string, string>>;
  /** Wann sie angelegt wurde, zum Sortieren ohne Nachrichten. "" bei den Beispielen. */
  angelegt: string;
  /** Je Person die Nachrichten von vor ihrem Beitritt, die sieht sie nicht. */
  verborgen: Readonly<Record<string, readonly string[]>>;
}

const [DEFNE, TANER, NAZLI, , SELIN] = BERATER;

type Zeile = [von: string, datum: string, zeit: string, text: string];

/** {t29} ist der Termin t29, {m200716} das Mitglied mit dieser Nummer. {t0} und {m0} gibt es nicht mehr. */
function nachricht([von, datum, zeit, text]: Zeile, id: string): MockNachricht {
  const verweise: NeueNachricht['verweise'] = [];
  const mitPlatzhaltern = text.replace(/\{([tm])(\d+)\}/g, (_, art: string, nr: string) => {
    const member = initialMembers.find((m) => m.num === Number(nr));
    verweise.push(
      art === 't'
        ? { art: 'termin', id: `t${nr}` }
        : { art: 'mitglied', id: member ? memberKey(member) : nr },
    );
    return VERWEIS;
  });
  return { id, vonId: personId(von), datum, zeit, text: mitPlatzhaltern, verweise };
}

const unterhaltung = (
  id: string,
  art: Unterhaltung['art'],
  name: string,
  personen: string[],
  ungelesen: number,
  zeilen: Zeile[],
  angelegtVon = '',
): MockUnterhaltung => {
  const nachrichten = zeilen.map((zeile, i) => nachricht(zeile, `${id}-${i + 1}`));
  return {
    id,
    art,
    name,
    angelegtVonId: angelegtVon && personId(angelegtVon),
    personenIds: personen.map(personId),
    verborgen: {},
    nachrichten,
    angelegt: '',
    // Anmelden kann man sich in der Demo nur als Defne.
    gelesen: { [personId(DEFNE)]: nachrichten.at(-1 - ungelesen)?.id ?? '' },
  };
};

// prettier-ignore
export const BEISPIELNACHRICHTEN: MockUnterhaltung[] = [
  unterhaltung('u1', 'direkt', '', [DEFNE, NAZLI], 1, [
    [DEFNE, '09.12.2026', '11:40', 'Der Meldezettel für {t12} liegt schon vor.'],
    [NAZLI, '10.12.2026', '10:21', 'Kannst du morgen {t23} übernehmen? Ich komme erst um 11:00.'],
  ]),
  unterhaltung('u2', 'alle', '', BERATER, 1, [
    [SELIN, '09.12.2025', '12:30', 'Diese Nachricht ist älter als ein Jahr und deshalb nicht mehr zu sehen.'],
    [TANER, '09.12.2026', '16:05', 'Am Dienstag ist von 11:30 bis 13:00 Teambesprechung. In dieser Zeit gibt es keine Termine.'],
    [DEFNE, '09.12.2026', '16:20', 'Danke, ich bin dabei.'],
    [SELIN, '10.12.2026', '10:12', '{t18} ist abgesagt. Um 11:30 ist also wieder etwas frei.'],
  ]),
  unterhaltung('u3', 'direkt', '', [DEFNE, TANER], 0, [
    [TANER, '09.12.2026', '14:30', 'Kannst du mir bei {m200716} helfen? Es geht um die Versicherungszeiten aus der Türkei.'],
    [DEFNE, '09.12.2026', '14:42', 'Ja, gern. Ich schaue mir die Akte an.'],
    [TANER, '10.12.2026', '09:05', 'Danke. Der nächste Termin ist {t29}.'],
    [DEFNE, '10.12.2026', '09:10', 'Passt, am Dienstag bin ich da.'],
  ]),
  unterhaltung('u4', 'gruppe', 'Pension', [DEFNE, TANER, SELIN], 0, [
    [TANER, '03.12.2026', '10:15', '{m200716} war gerade da. Für den Antrag fehlen noch Unterlagen.'],
    [DEFNE, '03.12.2026', '10:22', 'Danke. Gibt es schon einen neuen Termin?'],
    [TANER, '03.12.2026', '10:25', 'Ja: {t29}'],
  ], DEFNE),
  unterhaltung('u5', 'direkt', '', [DEFNE, SELIN], 0, [
    [SELIN, '02.12.2026', '11:00', 'Die Akte von {m0} ist gelöscht. Damit ist auch {t0} weg.'],
    [DEFNE, '02.12.2026', '11:05', 'Danke für die Info.'],
  ]),
];
