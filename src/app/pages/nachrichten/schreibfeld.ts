import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  computed,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideCalendarDays, LucideSend, LucideUser, LucideX } from '@lucide/angular';
import {
  Observable,
  Subject,
  catchError,
  defaultIfEmpty,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';
import { heute } from '../../core/heute';
import {
  Leistung,
  NachrichtInhalt,
  Termin,
  Verweis,
  memberKey,
  memberName,
} from '../../core/models';
import {
  Ausloeser,
  LEER,
  VERWEIS,
  ausloeser,
  ausschnitt,
  enthaeltWoerter,
  ersetze,
  naechsteZuerst,
  teile,
  zuLang,
} from '../../core/nachrichten';
import { LeistungService, MemberService, TerminService } from '../../core/services';
import { plusTage } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { leistungsName } from '../kalender/leistungsinfo';
import { ohneGeloeschtes } from './einfuegen';
import { verweisText } from './verweis';

const MAX_TREFFER = 8;
/** So viele Tage zurück und voraus lassen sich Termine einfügen. */
const TAGE_ZURUECK = 30;
const TAGE_VORAUS = 365;
const UMBRUCH: NachrichtInhalt = { text: '\n', verweise: [] };
/** So oft lässt sich „Rückgängig“ drücken. */
const MAX_SCHRITTE = 100;

interface Treffer {
  verweis: Verweis;
  termin?: Termin;
}

interface Auswahl extends Ausloeser {
  treffer: Treffer[];
  /** Es kann mehr geben, als in die Liste passen. */
  mehr: boolean;
}

/** Ein Stand des Feldes für „Rückgängig“. */
interface Schritt {
  inhalt: NachrichtInhalt;
  cursor: number;
  /** Womit er entstanden ist. Zusammenhängendes Tippen ist ein einziger Schritt. */
  durch: string;
}

/**
 * Das Eingabefeld einer Unterhaltung. / fügt einen Termin ein, \ ein Mitglied.
 *
 * Ein textarea kann keine Marken zeigen, deshalb ist es ein bearbeitbares div. Normales Tippen macht der
 * Browser selbst, danach wird das Feld mit lies() gelesen. Alles andere rechnet auf dem Text und zeichnet
 * das Feld mit zeichne() neu. Eine Marke zählt dabei als ein Zeichen.
 */
@Component({
  selector: 'app-schreibfeld',
  imports: [TPipe, LucideCalendarDays, LucideSend, LucideUser, LucideX],
  templateUrl: './schreibfeld.html',
  styleUrls: ['./schreibfeld.css', './verweis.css'],
})
export class Schreibfeld {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly members = inject(MemberService);
  private readonly termine = inject(TerminService);
  private readonly leistungenService = inject(LeistungService);
  private readonly stand = inject(NachrichtenStand);
  protected readonly sprache = inject(SpracheService);

  /** Bleibt gleich, solange es die Komponente gibt: Jede Unterhaltung bekommt ein eigenes Feld. */
  readonly unterhaltung = input.required<string>();

  protected readonly heute = heute;
  protected readonly leistung = leistungsName;
  /** Kommen mit den Terminen, für die Namen in der Auswahl. */
  protected readonly leistungen = signal<Leistung[]>([]);

  protected readonly inhalt = signal(LEER);
  protected readonly zuLang = computed(() => zuLang(this.inhalt()));
  protected readonly kannSenden = computed(() => {
    const text = this.inhalt().text.trim();
    const nurKnopf = this.durchKnopf() && text.length === 1;
    return !this.zuLang() && !!text && !nurKnopf;
  });
  /** Nur für Vorleseprogramme. */
  protected readonly ansage = signal('');

  protected readonly auswahl = signal<Auswahl | null>(null);
  protected readonly aktiv = signal(0);
  /** Von der Oberkante der Unterhaltung bis zum Feld. Darüber hinaus wäre die Auswahl abgeschnitten. */
  protected readonly platz = signal(0);

  private readonly feldRef = viewChild.required<ElementRef<HTMLElement>>('feld');
  private readonly terminVorlage = viewChild.required<ElementRef<HTMLElement>>('terminVorlage');
  private readonly mitgliedVorlage = viewChild.required<ElementRef<HTMLElement>>('mitgliedVorlage');

  /** Was hinter den Marken im Feld steckt. */
  private readonly bekannte = new Map<string, Verweis>();
  private readonly suche = new Subject<Ausloeser | null>();
  /** Alle Termine für die Auswahl, geladen beim Öffnen. */
  private terminListe?: Observable<Termin[]>;
  /** Wonach gerade gesucht wird. Die Treffer dazu kommen erst danach. */
  private gesucht: Ausloeser | null = null;
  /** Escape gedrückt: Für das / oder \ an dieser Stelle bleibt die Auswahl zu. */
  private abgelehnt: number | null = null;
  /** Das / oder \ kommt vom Knopf und verschwindet beim Abbrechen wieder. */
  private readonly durchKnopf = signal(false);
  private cursor = 0;
  /** Das Feld ist gezeichnet. */
  private readonly bereit = signal(false);

  private schritte: Schritt[] = [];
  private schritt = 0;

  constructor() {
    this.suche
      .pipe(
        switchMap((a) => (a ? this.finde(a) : of(null))),
        takeUntilDestroyed(),
      )
      .subscribe((auswahl) => this.zeigeAuswahl(auswahl));

    const groesse = new ResizeObserver(() => this.platz.set(this.host.offsetTop));
    afterNextRender(() => {
      const entwurf = this.stand.entwuerfe().get(this.unterhaltung()) ?? LEER;
      this.zeichne(entwurf, entwurf.text.length);
      this.schritte = [{ inhalt: entwurf, cursor: this.cursor, durch: '' }];
      this.bereit.set(true);
      groesse.observe(this.host);
      groesse.observe(this.host.offsetParent!);
    });
    // Was nicht gesendet werden konnte, kommt zurück ins Feld, vor schon neu Getipptes.
    effect(() => {
      if (!this.bereit()) return;
      const id = this.unterhaltung();
      const zurueck = this.stand.gescheitert().filter((g) => g.unterhaltung === id);
      if (!zurueck.length) return;
      this.stand.gescheitert.update((alle) => alle.filter((g) => g.unterhaltung !== id));
      untracked(() => {
        for (const { inhalt } of zurueck.reverse()) {
          const umbruch = this.inhalt().text ? '\n' : '';
          this.aendere(0, 0, { ...inhalt, text: inhalt.text + umbruch });
        }
      });
    });
    inject(DestroyRef).onDestroy(() => groesse.disconnect());
  }

  fokussiere(): void {
    this.feld.focus();
    this.setzeCursor(this.cursor);
  }

  // ---------- Tastatur und Maus ----------

  /**
   * An Handy und Tablet macht Enter eine neue Zeile, gesendet wird mit dem Knopf. Umschalt+Enter gibt
   * es dort nicht. Mit einer angesteckten Tastatur sendet Strg+Enter.
   */
  protected amHandy(): boolean {
    return window.matchMedia('(pointer: coarse)').matches;
  }

  protected taste(e: KeyboardEvent): void {
    if (e.isComposing) return;
    const strg = (e.ctrlKey || e.metaKey) && !e.altKey;
    const taste = e.key.toLowerCase();
    const anzahl = this.auswahl()?.treffer.length ?? 0;
    const nimmt = (e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey;

    if (strg && (taste === 'z' || taste === 'y')) {
      this.gehe(taste === 'y' || e.shiftKey ? 1 : -1);
    } else if (this.gesucht && e.key === 'Escape') {
      e.stopPropagation();
      this.brichAb();
    } else if (anzahl && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      this.markiere((this.aktiv() + (e.key === 'ArrowDown' ? 1 : -1) + anzahl) % anzahl);
    } else if (nimmt && this.gesucht && (anzahl || this.laedt())) {
      this.nimm();
    } else if (e.key === 'Enter') {
      if (e.shiftKey || (this.amHandy() && !strg)) this.fuegeEin(UMBRUCH);
      else this.sende();
    } else {
      // Pos1 landet sonst hinter einer Marke, die am Anfang der Zeile steht.
      if (e.key === 'Home' && !strg && !e.shiftKey) setTimeout(() => this.vorDieMarke());
      return;
    }
    e.preventDefault();
  }

  protected vorEingabe(e: InputEvent): void {
    const [von, bis] = this.markiert();
    const { text } = this.inhalt();
    const loescht = { deleteContentBackward: von - 1, deleteContentForward: von }[e.inputType];

    if (e.inputType === 'historyUndo') this.gehe(-1);
    else if (e.inputType === 'historyRedo') this.gehe(1);
    else if (e.inputType === 'insertLineBreak') this.fuegeEin(UMBRUCH);
    // Manche Bildschirmtastaturen melden Enter nur hier.
    else if (e.inputType === 'insertParagraph') {
      if (this.gesucht && (this.auswahl()?.treffer.length || this.laedt())) this.nimm();
      else if (this.amHandy()) this.fuegeEin(UMBRUCH);
      else this.sende();
    } else if (von === bis && loescht !== undefined && text[loescht] === VERWEIS) {
      this.aendere(loescht, loescht + 1, LEER);
    } else if (!e.inputType.startsWith('format')) return;
    e.preventDefault();
  }

  protected getippt(e: Event): void {
    const durch = (e as InputEvent).inputType;
    this.inhalt.set(this.lies(this.feld));
    this.cursor = this.markiert()[1];
    this.merke(durch);
    this.pruefe();
  }

  /** Der Cursor hat sich bewegt. */
  protected cursorBewegt(): void {
    if (document.activeElement !== this.feld) return;
    const [von, bis] = this.markiert();
    this.cursor = bis;
    if (this.gesucht && (von !== bis || !this.ausloeserHier())) this.schliesse();
  }

  protected kopiere(e: ClipboardEvent, ausschneiden: boolean): void {
    const [von, bis] = this.markiert();
    if (von === bis) return;
    e.preventDefault();
    const inhalt = ausschnitt(this.inhalt(), von, bis);
    const klartext = teile(inhalt)
      .map((teil) => (typeof teil === 'string' ? teil : this.sprache.t(verweisText(teil))))
      .join('');
    e.clipboardData?.setData('text/plain', klartext);
    this.stand.kopiert = { klartext, inhalt };
    if (ausschneiden) this.aendere(von, bis, LEER);
  }

  /** Von anderswo kommt nur reiner Text herein. */
  protected fuegeZwischenablageEin(e: ClipboardEvent): void {
    e.preventDefault();
    const text = (e.clipboardData?.getData('text/plain') ?? '').replaceAll('\r', '');
    const { kopiert } = this.stand;
    this.fuegeEin(
      kopiert?.klartext === text
        ? ohneGeloeschtes(kopiert.inhalt)
        : { text: text.replaceAll(VERWEIS, ''), verweise: [] },
    );
  }

  /** In einer Marke kann kein Cursor stehen. Er kommt dahinter, das Feld behält den Fokus. */
  protected gedrueckt(e: MouseEvent): void {
    const stelle = this.stelleDerMarke(e);
    if (stelle === null) return;
    e.preventDefault();
    if ((e.target as Element).closest('button')) return;
    this.feld.focus();
    this.setzeCursor(stelle + 1);
  }

  /** Das × auf einer Marke. */
  protected geklickt(e: MouseEvent): void {
    const stelle = this.stelleDerMarke(e);
    if (stelle === null || !(e.target as Element).closest('button')) return;
    this.aendere(stelle, stelle + 1, LEER);
  }

  private stelleDerMarke(e: MouseEvent): number | null {
    const marke = (e.target as Element).closest<HTMLElement>('.verweis');
    return marke && this.stelle(this.feld, [...this.feld.childNodes].indexOf(marke));
  }

  /** Die Knöpfe für Termin und Mitglied schreiben / oder \ ins Feld und öffnen damit die Auswahl. */
  protected perKnopf(art: Verweis['art']): void {
    const offen = this.gesucht?.art;
    if (offen) this.brichAb();
    if (document.activeElement !== this.feld) this.fokussiere();
    if (offen === art) return;
    // Markierter Text bleibt stehen.
    const [, stelle] = this.markiert();
    const davor = this.inhalt().text.slice(0, stelle);
    const abstand = davor && !/\s$/.test(davor) ? ' ' : '';
    this.aendere(stelle, stelle, {
      text: abstand + (art === 'termin' ? '/' : '\\'),
      verweise: [],
    });
    this.durchKnopf.set(true);
  }

  protected sende(): void {
    // Das Zeichen vom Knopf gehört nicht zur Nachricht, solange noch nichts gesucht wurde.
    if (this.durchKnopf() && !this.gesucht?.suche) this.brichAb();
    if (!this.kannSenden()) return;
    this.schliesse();
    const inhalt = gekuerzt(this.inhalt());
    const id = this.unterhaltung();
    this.zeichne(LEER, 0);
    this.schritte = [{ inhalt: LEER, cursor: 0, durch: '' }];
    this.schritt = 0;
    this.stand.merkeEntwurf(id, null);
    this.stand
      .senden(id, inhalt)
      .subscribe(() => this.ansage.set(this.sprache.t('Nachricht gesendet')));
  }

  // ---------- Auswahl mit / und \ ----------

  private ausloeserHier(): Ausloeser | null {
    const [von, bis] = this.markiert();
    return von === bis ? ausloeser(this.inhalt().text.slice(0, bis)) : null;
  }

  private pruefe(): void {
    const a = this.ausloeserHier();
    if (a?.von !== this.abgelehnt) this.abgelehnt = null;
    if (!a || this.abgelehnt !== null) return this.schliesse();
    this.gesucht = a;
    this.suche.next(a);
  }

  /** Die Treffer gehören noch zu einer früheren Eingabe, oder es gibt noch keine. */
  private laedt(): boolean {
    const [a, b] = [this.auswahl(), this.gesucht];
    return a?.art !== b?.art || a?.von !== b?.von || a?.suche !== b?.suche;
  }

  /** Enter oder Tab. Solange geladen wird, passiert nichts, sonst träfe es das Falsche. */
  private nimm(): void {
    if (!this.laedt()) this.waehle(this.aktiv());
  }

  private finde(a: Ausloeser): Observable<Auswahl | null> {
    const gefunden: Observable<Treffer[]> =
      a.art === 'termin'
        ? this.ladeTermine().pipe(
            map((termine) =>
              termine
                .filter((t) => enthaeltWoerter(this.suchtext(t), a.suche))
                .map((termin) => ({
                  termin,
                  verweis: { art: 'termin', id: termin.id, termin } as const,
                })),
            ),
          )
        : this.members.search(a.suche).pipe(
            map((mitglieder) =>
              mitglieder.map((m) => ({
                verweis: { art: 'mitglied', id: memberKey(m), name: memberName(m) } as const,
              })),
            ),
          );
    return gefunden.pipe(
      map((alle) =>
        // „\ Kırdal bitte anrufen“: Sobald mit Leerzeichen nichts mehr passt, ist es normaler Text.
        !alle.length && /\s/.test(a.suche)
          ? null
          : {
              ...a,
              treffer: alle.slice(0, MAX_TREFFER),
              // Die Suche nach Mitgliedern liefert selbst höchstens 8.
              mehr: alle.length > MAX_TREFFER || (a.art === 'mitglied' && alle.length === 8),
            },
      ),
      defaultIfEmpty(null), // Die Suche am Server ist fehlgeschlagen.
      catchError(() => of(null)),
    );
  }

  private ladeTermine(): Observable<Termin[]> {
    this.terminListe ??= forkJoin([
      this.termine.list(plusTage(heute(), -TAGE_ZURUECK), plusTage(heute(), TAGE_VORAUS), true),
      this.leistungenService.list(),
    ]).pipe(
      tap(([, leistungen]) => this.leistungen.set(leistungen)),
      map(([termine]) => naechsteZuerst(termine)),
      shareReplay(1),
    );
    return this.terminListe;
  }

  private suchtext(t: Termin): string {
    return [
      this.sprache.wochentag(t.datum),
      t.datum,
      t.datum === heute() ? this.sprache.t('Heute') : '',
      t.von,
      t.name,
      this.sprache.t(leistungsName(t, this.leistungen())),
      t.beraterId ? t.berater : this.sprache.t('Allgemein'),
      t.status === 'Abgesagt' ? this.sprache.t('Abgesagt') : '',
    ].join(' ');
  }

  private zeigeAuswahl(auswahl: Auswahl | null): void {
    this.auswahl.set(auswahl);
    this.aktiv.set(0);
    if (!auswahl) {
      this.gesucht = null;
      return;
    }
    this.platz.set(this.host.offsetTop);
    const n = auswahl.treffer.length;
    this.ansage.set(
      n ? this.sprache.satz('anzahlTreffer', { n }) : this.sprache.t('Keine Treffer'),
    );
  }

  private schliesse(): void {
    this.durchKnopf.set(false);
    this.gesucht = null;
    this.terminListe = undefined;
    this.suche.next(null);
  }

  /** Schließen ohne Auswahl. */
  protected brichAb(): void {
    const a = this.gesucht;
    if (!a) return;
    const nurKnopf = this.durchKnopf() && !a.suche;
    this.schliesse();
    if (nurKnopf) this.aendere(a.von, a.von + 1, LEER);
    else this.abgelehnt = a.von;
  }

  protected markiere(i: number): void {
    this.aktiv.set(i);
    this.host.querySelector(`#treffer-${i}`)?.scrollIntoView({ block: 'nearest' });
  }

  protected waehle(i: number): void {
    const treffer = this.auswahl()?.treffer[i];
    const a = this.ausloeserHier();
    if (!treffer || !a) return;
    const bis = a.von + 1 + a.suche.length;
    const danach = /^\s/.test(this.inhalt().text.slice(bis)) ? '' : ' ';
    this.aendere(a.von, bis, { text: VERWEIS + danach, verweise: [treffer.verweis] });
    if (!danach) this.setzeCursor(a.von + 2);
  }

  // ---------- Inhalt ändern, auch rückgängig ----------

  private fuegeEin(neu: NachrichtInhalt): void {
    this.aendere(...this.markiert(), neu);
  }

  private aendere(von: number, bis: number, neu: NachrichtInhalt): void {
    this.zeichne(ersetze(this.inhalt(), von, bis, neu), von + neu.text.length);
    this.merke('');
    this.pruefe();
  }

  private merke(durch: string): void {
    const inhalt = this.inhalt();
    this.stand.merkeEntwurf(this.unterhaltung(), inhalt);
    const neu: Schritt = { inhalt, cursor: this.cursor, durch };
    const letzter = this.schritte[this.schritt];
    const amWortende = /\s/.test(inhalt.text[this.cursor - 1] ?? '');
    this.schritte.length = this.schritt + 1;
    if (durch && letzter.durch === durch && !amWortende) {
      this.schritte[this.schritt] = neu;
      return;
    }
    this.schritte.push(neu);
    if (this.schritte.length > MAX_SCHRITTE) this.schritte.shift();
    this.schritt = this.schritte.length - 1;
  }

  /** -1 macht rückgängig, 1 stellt wieder her. */
  private gehe(richtung: 1 | -1): void {
    const schritt = this.schritte[this.schritt + richtung];
    if (!schritt) return;
    this.schritt += richtung;
    this.schliesse();
    this.zeichne(schritt.inhalt, schritt.cursor);
    this.stand.merkeEntwurf(this.unterhaltung(), schritt.inhalt);
  }

  // ---------- Das bearbeitbare div ----------

  private get feld(): HTMLElement {
    return this.feldRef().nativeElement;
  }

  private zeichne(inhalt: NachrichtInhalt, cursor: number): void {
    const knoten: Node[] = teile(inhalt).map((teil) =>
      typeof teil === 'string' ? document.createTextNode(teil) : this.marke(teil),
    );
    // Ohne diesen Umbruch zeigt der Browser eine leere letzte Zeile nicht an.
    if (/(\n|\uFFFC)$/.test(inhalt.text)) knoten.push(document.createElement('br'));
    this.feld.replaceChildren(...knoten);
    this.inhalt.set(inhalt);
    this.cursor = cursor;
    if (document.activeElement === this.feld) this.setzeCursor(cursor);
  }

  private marke(v: Verweis): HTMLElement {
    const text = this.sprache.t(verweisText(v, this.sprache));
    const vorlage = v.art === 'termin' ? this.terminVorlage() : this.mitgliedVorlage();
    const marke = vorlage.nativeElement.cloneNode(true) as HTMLElement;
    marke.dataset['verweis'] = `${v.art} ${v.id}`;
    this.bekannte.set(marke.dataset['verweis'], v);
    marke.querySelector('span')!.textContent = text;
    marke
      .querySelector('button')!
      .setAttribute('aria-label', this.sprache.satz('entfernen', { text }));
    return marke;
  }

  private lies(wurzel: Node): NachrichtInhalt {
    let text = '';
    const verweise: Verweis[] = [];
    wurzel.childNodes.forEach((knoten, i) => {
      const verweis = this.bekannte.get((knoten as HTMLElement).dataset?.['verweis'] ?? '');
      if (verweis) {
        text += VERWEIS;
        verweise.push(verweis);
      } else if (knoten.nodeName === 'BR') {
        // Der letzte hält nur die Zeile offen, siehe zeichne().
        if (i < wurzel.childNodes.length - 1) text += '\n';
      } else {
        text += (knoten.textContent ?? '').replaceAll('\u00a0', ' ').replaceAll(VERWEIS, '');
      }
    });
    return { text, verweise };
  }

  /** Eine Stelle im Dokument als Stelle im Text. */
  private stelle(knoten: Node, versatz: number): number {
    const bereich = document.createRange();
    bereich.setStart(this.feld, 0);
    bereich.setEnd(knoten, versatz);
    return this.lies(bereich.cloneContents()).text.length;
  }

  /** Anfang und Ende der Markierung im Text, beim Cursor zweimal dieselbe Stelle. */
  private markiert(): [von: number, bis: number] {
    const auswahl = getSelection();
    if (!auswahl?.rangeCount || !this.feld.contains(auswahl.anchorNode)) {
      return [this.cursor, this.cursor];
    }
    const bereich = auswahl.getRangeAt(0);
    return [
      this.stelle(bereich.startContainer, bereich.startOffset),
      this.stelle(bereich.endContainer, bereich.endOffset),
    ];
  }

  private setzeCursor(stelle: number): void {
    this.cursor = stelle;
    this.waehleStelle(stelle);
    if (stelle === this.inhalt().text.length) this.feld.scrollTop = this.feld.scrollHeight;
  }

  private waehleStelle(stelle: number): void {
    const knoten = [...this.feld.childNodes];
    let rest = stelle;
    let i = 0;
    for (; i < knoten.length && rest > 0; i++) {
      const text = knoten[i].nodeType === Node.TEXT_NODE ? (knoten[i] as Text) : null;
      const laenge = text?.length ?? 1;
      if (text && rest <= laenge) return this.setzeAuswahl(text, rest);
      rest -= laenge;
    }
    const naechster = knoten[i];
    if (naechster?.nodeType === Node.TEXT_NODE) this.setzeAuswahl(naechster, 0);
    else this.setzeAuswahl(this.feld, i);
  }

  private setzeAuswahl(knoten: Node, versatz: number): void {
    getSelection()?.collapse(knoten, versatz);
    // Beim Zeichnen springt das Feld an den Anfang. Der Cursor soll zu sehen sein.
    const bereich = document.createRange();
    bereich.setStart(knoten, versatz);
    const cursor = bereich.getClientRects()[0];
    const feld = this.feld.getBoundingClientRect();
    if (!cursor) this.feld.scrollTop = this.feld.scrollHeight;
    else if (cursor.bottom > feld.bottom - 8)
      this.feld.scrollTop += cursor.bottom - feld.bottom + 8;
    else if (cursor.top < feld.top + 8) this.feld.scrollTop -= feld.top - cursor.top + 8;
  }

  private vorDieMarke(): void {
    const [von, bis] = this.markiert();
    const { text } = this.inhalt();
    const amAnfang = von === 1 || text[von - 2] === '\n';
    if (von === bis && text[von - 1] === VERWEIS && amAnfang) this.setzeCursor(von - 1);
  }
}

/** Ohne Leerraum am Anfang und Ende. Verweise zählen nicht als Leerraum. */
const gekuerzt = ({ text, verweise }: NachrichtInhalt): NachrichtInhalt => ({
  text: text.trim(),
  verweise,
});
