import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, defer, of } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { dateityp, mitUnterordnern, pruefeDatei, teileName, wegZu } from '../dateien';
import { heute } from '../heute';
import { Datei, DateiAngaben, GeloeschteDatei, Ordner, OrdnerAngaben } from '../models';
import { AuthService, DateienService } from '../services';
import { einfach } from '../suche';
import { personId } from './beispielpersonen';

/** Die Demo der Seite „Dateien“. Alles erfunden und nur im Speicher, mit denselben Regeln wie der Server. */

const VERGEBEN = 'Diesen Namen gibt es hier schon';
const UNGUELTIG = 'Bitte die Eingaben prüfen.';
const FEHLT = 'Das gibt es nicht mehr.';

const START_ORDNER: Ordner[] = [
  { id: 'o1', name: 'Formulare', oberordnerId: '' },
  { id: 'o2', name: 'Pension', oberordnerId: 'o1' },
  { id: 'o3', name: 'Steuerausgleich', oberordnerId: 'o1' },
  { id: 'o4', name: 'Vorlagen', oberordnerId: '' },
  { id: 'o5', name: 'Anleitungen', oberordnerId: '' },
];

/** Eine sehr kleine PDF-Seite mit einer Zeile. Der Text darf keine Umlaute und Klammern haben. */
function pdf(zeile: string): Blob {
  const inhalt = `BT /F1 18 Tf 72 760 Td (${zeile}) Tj ET`;
  const objekte = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${inhalt.length}>>stream\n${inhalt}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
  let text = '%PDF-1.4\n';
  const stellen = objekte.map((objekt, i) => {
    const stelle = text.length;
    text += `${i + 1} 0 obj${objekt}endobj\n`;
    return String(stelle).padStart(10, '0') + ' 00000 n \n';
  });
  const xref = text.length;
  text += `xref\n0 6\n0000000000 65535 f \n${stellen.join('')}`;
  text += `trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([text], { type: 'application/pdf' });
}

interface Eintrag {
  datei: Datei;
  inhalt: Blob;
}

const beispiel = (id: string, name: string, ordnerId: string, von: string, am: string): Eintrag => {
  const inhalt = pdf(`Beispieldatei ${id} der Demo`);
  return {
    datei: {
      id,
      name,
      ordnerId,
      dateityp: 'application/pdf',
      groesse: inhalt.size,
      hochgeladenVonId: personId(von),
      hochgeladenVon: von,
      hochgeladenAm: am,
    },
    inhalt,
  };
};

const gleich = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
const nachName = <T extends { name: string }>(liste: T[]): T[] =>
  [...liste].sort((a, b) => a.name.localeCompare(b.name, 'de'));

@Injectable()
export class DateienDemo extends DateienService {
  private readonly auth = inject(AuthService);
  private readonly meldung = inject(MeldungService);

  private alleOrdner = START_ORDNER;
  private alle: Eintrag[] = [
    beispiel('d1', 'Antrag Alterspension.pdf', 'o2', 'Defne Duru', '02.11.2026'),
    beispiel('d2', 'Checkliste Pension.pdf', 'o2', 'Nazlı Şenova', '18.11.2026'),
    beispiel('d3', 'Vollmacht.pdf', 'o1', 'Taner Kumsal', '14.09.2026'),
    beispiel('d4', 'Briefvorlage.pdf', 'o4', 'Defne Duru', '05.10.2026'),
    beispiel('d5', 'Willkommen.pdf', '', 'Defne Duru', '01.12.2026'),
  ];
  /** Die zuletzt gelöschte steht vorne. */
  private geloescht: (Eintrag & { geloeschtVon: string; geloeschtAm: string; lagIn: string })[] =
    [];
  private readonly adressen = new Map<string, string>();
  private zaehler = 100;

  ordner(): Observable<Ordner[]> {
    return defer(() => of(nachName(this.alleOrdner)));
  }

  ordnerAnlegen(neu: OrdnerAngaben): Observable<Ordner> {
    return this.speichereOrdner(`o${++this.zaehler}`, neu);
  }

  ordnerAendern(id: string, angaben: OrdnerAngaben): Observable<Ordner> {
    return defer(() => {
      if (!this.alleOrdner.some((o) => o.id === id)) return this.abgelehnt(FEHLT);
      if (mitUnterordnern(this.alleOrdner, id).has(angaben.oberordnerId)) {
        return this.abgelehnt(UNGUELTIG);
      }
      return this.speichereOrdner(id, angaben);
    });
  }

  ordnerLoeschen(id: string): Observable<void> {
    return defer(() => {
      const weg = mitUnterordnern(this.alleOrdner, id);
      // Erst die Dateien, solange es ihren Weg noch gibt.
      for (const e of this.alle.filter((e) => weg.has(e.datei.ordnerId))) this.inDenPapierkorb(e);
      this.alleOrdner = this.alleOrdner.filter((o) => !weg.has(o.id));
      return of(undefined);
    });
  }

  dateien(ordnerId: string, suche: string): Observable<Datei[]> {
    return defer(() => {
      const gesucht = einfach(suche.trim());
      const passt = (d: Datei) =>
        gesucht ? einfach(d.name).includes(gesucht) : d.ordnerId === ordnerId;
      const treffer = nachName(this.alle.map((e) => e.datei).filter(passt));
      return of(gesucht ? treffer.slice(0, 100) : treffer);
    });
  }

  hochladen(ordnerId: string, datei: File): Observable<Datei> {
    return defer(() => {
      const fehler = pruefeDatei(datei);
      if (fehler) return this.abgelehnt(fehler);
      if (!this.gibtOrdner(ordnerId)) return this.abgelehnt(FEHLT);
      const neu: Datei = {
        id: `d${++this.zaehler}`,
        name: this.freierName(datei.name, ordnerId),
        ordnerId,
        dateityp: dateityp(datei.name)!,
        groesse: datei.size,
        hochgeladenVonId: this.auth.sitzung()?.id ?? '',
        hochgeladenVon: this.auth.sitzung()?.name ?? '',
        hochgeladenAm: heute(),
      };
      this.alle = [...this.alle, { datei: neu, inhalt: datei.slice(0, datei.size, neu.dateityp) }];
      return of(neu);
    });
  }

  dateiAdresse(id: string): string | null {
    const eintrag = this.alle.find((e) => e.datei.id === id);
    if (!eintrag) return null;
    let adresse = this.adressen.get(id);
    if (!adresse) this.adressen.set(id, (adresse = URL.createObjectURL(eintrag.inhalt)));
    return adresse;
  }

  aendern(id: string, { name, ordnerId }: DateiAngaben): Observable<Datei> {
    return defer(() => {
      const eintrag = this.alle.find((e) => e.datei.id === id);
      if (!eintrag || !this.gibtOrdner(ordnerId)) return this.abgelehnt(FEHLT);
      const endung = teileName(eintrag.datei.name)[1];
      if (!gleich(teileName(name)[1], endung)) return this.abgelehnt(UNGUELTIG);
      if (this.istVergeben(name, ordnerId, id)) return this.abgelehnt(VERGEBEN);
      const datei = { ...eintrag.datei, name, ordnerId };
      this.alle = this.alle.map((e) => (e === eintrag ? { ...e, datei } : e));
      return of(datei);
    });
  }

  loeschen(id: string): Observable<void> {
    return defer(() => {
      const eintrag = this.alle.find((e) => e.datei.id === id);
      if (!eintrag) return this.abgelehnt(FEHLT);
      this.inDenPapierkorb(eintrag);
      return of(undefined);
    });
  }

  papierkorb(): Observable<GeloeschteDatei[]> {
    return defer(() =>
      of(this.geloescht.map(({ datei, inhalt, ...wann }) => ({ ...datei, ...wann }))),
    );
  }

  wiederherstellen(id: string): Observable<Datei> {
    return defer(() => {
      const eintrag = this.geloescht.find((e) => e.datei.id === id);
      if (!eintrag) return this.abgelehnt(FEHLT);
      const { datei: alt, inhalt } = eintrag;
      const ordnerId = this.gibtOrdner(alt.ordnerId) ? alt.ordnerId : '';
      const datei = { ...alt, ordnerId, name: this.freierName(alt.name, ordnerId) };
      this.geloescht = this.geloescht.filter((e) => e !== eintrag);
      this.alle = [...this.alle, { datei, inhalt }];
      return of(datei);
    });
  }

  private speichereOrdner(id: string, { name, oberordnerId }: OrdnerAngaben): Observable<Ordner> {
    return defer(() => {
      if (!this.gibtOrdner(oberordnerId)) return this.abgelehnt(FEHLT);
      const vergeben = this.alleOrdner.some(
        (o) => o.id !== id && o.oberordnerId === oberordnerId && gleich(o.name, name),
      );
      if (vergeben) return this.abgelehnt(VERGEBEN);
      const ordner = { id, name, oberordnerId };
      this.alleOrdner = [...this.alleOrdner.filter((o) => o.id !== id), ordner];
      return of(ordner);
    });
  }

  private inDenPapierkorb(eintrag: Eintrag): void {
    this.alle = this.alle.filter((e) => e !== eintrag);
    this.geloescht.unshift({
      ...eintrag,
      geloeschtVon: this.auth.sitzung()?.name ?? '',
      geloeschtAm: heute(),
      lagIn: wegZu(this.alleOrdner, eintrag.datei.ordnerId)
        .map((o) => o.name)
        .join(' / '),
    });
  }

  private gibtOrdner(id: string): boolean {
    return !id || this.alleOrdner.some((o) => o.id === id);
  }

  private istVergeben(name: string, ordnerId: string, ausser = ''): boolean {
    return this.alle.some(
      ({ datei }) => datei.id !== ausser && datei.ordnerId === ordnerId && gleich(datei.name, name),
    );
  }

  /** „Antrag.pdf“, sonst „Antrag (2).pdf“ und so weiter. */
  private freierName(name: string, ordnerId: string): string {
    const [stamm, endung] = teileName(name);
    let frei = name;
    for (let n = 2; this.istVergeben(frei, ordnerId); n++) frei = `${stamm} (${n})${endung}`;
    return frei;
  }

  /** Wie mit Backend: Meldung zeigen, und es kommt kein Wert. */
  private abgelehnt(text: string): Observable<never> {
    this.meldung.zeige(text, 'hinweis');
    return EMPTY;
  }
}
