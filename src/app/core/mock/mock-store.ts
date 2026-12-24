import { Injectable, computed, signal } from '@angular/core';
import { Leistung, MemberAkte, Sperre, Termin, memberKey } from '../models';
import { TOTAL_MEMBERS, generateDetail, initialMembers } from './beispieldaten';
import { BEISPIELNACHRICHTEN, MockUnterhaltung } from './beispielnachrichten';
import { ANWESEND, LEISTUNGEN, SPERREN, TERMINE } from './beispieltermine';

/** Der gemeinsame Speicher aller Mock-Services. Beim Neuladen der Seite ist alles wieder wie am Anfang. */
@Injectable({ providedIn: 'root' })
export class MockStore {
  /** Stand beim Start, als Vergleich für die Zahlen der Übersicht. */
  readonly start: readonly MemberAkte[] = initialMembers.map((member) => ({
    member,
    detail: generateDetail(member),
  }));

  private readonly _akten = signal(this.start);
  readonly akten = this._akten.asReadonly();

  readonly leistungen = signal<readonly Leistung[]>(LEISTUNGEN);
  readonly termine = signal<readonly Termin[]>(TERMINE);
  /** Wer an welchem Tag da ist. Tage ohne Eintrag fehlen. */
  readonly anwesend = signal<Readonly<Record<string, string[]>>>(ANWESEND);
  readonly sperren = signal<readonly Sperre[]>(SPERREN);

  /** Die mit der neuesten Nachricht zuerst. */
  readonly unterhaltungen = signal<readonly MockUnterhaltung[]>(BEISPIELNACHRICHTEN);

  /** Im Speicher liegen 25 Beispiele, gezählt werden alle Mitglieder des Vereins. */
  readonly gesamt = computed(() => TOTAL_MEMBERS + this.akten().length - this.start.length);

  /** Zählt nur hinauf, damit eine gelöschte Nummer nie noch einmal vergeben wird. */
  private letzteNummer = Math.max(...initialMembers.map((m) => m.num));

  get naechsteNummer(): number {
    return this.letzteNummer + 1;
  }

  finde(key: string): MemberAkte | undefined {
    return this.akten().find((a) => memberKey(a.member) === key);
  }

  hinzufuegen(akte: MemberAkte): MemberAkte {
    this.letzteNummer = Math.max(this.letzteNummer, akte.member.num);
    this._akten.update((akten) => [...akten, akte]);
    return akte;
  }

  aendern(key: string, aendere: (akte: MemberAkte) => MemberAkte): MemberAkte {
    const alt = this.finde(key);
    if (!alt) throw new Error(`Mitglied ${key} gibt es nicht.`);
    const neu = aendere(alt);
    this._akten.update((akten) => akten.map((a) => (a === alt ? neu : a)));
    return neu;
  }

  loeschen(key: string): void {
    this._akten.update((akten) => akten.filter((a) => memberKey(a.member) !== key));
    this.termine.update((termine) => termine.filter((t) => t.mitglied !== key));
  }
}
