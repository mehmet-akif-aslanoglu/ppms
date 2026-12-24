import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  LucideCalendarDays,
  LucideChevronLeft,
  LucideChevronRight,
  LucideFileDown,
} from '@lucide/angular';
import { forkJoin, fromEvent, map, switchMap } from 'rxjs';
import { formatDatum, parseDatum, sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { BERATER, NeuerTermin, Tagesplan, Termin } from '../../core/models';
import { DienstplanService, LeistungService, TerminService } from '../../core/services';
import {
  ganzeWoche,
  oeffnungstagAus,
  monatsraster,
  plusTage,
  tagAus,
  wochentageMitTermin,
} from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { DruckService } from '../../shared/druck.service';
import { Monat } from './monat';
import { Raster } from './raster';
import { TerminAktionen } from './termin-aktionen';
import { TerminListe } from './termin-liste';
import { Terminauszug, Terminblatt } from './terminblatt';

type Ansicht = 'tag' | 'woche' | 'monat' | 'liste';

/** So viele Tage zeigt die Liste auf einmal. */
const LISTENTAGE = 60;

/**
 * Rahmen für die vier Ansichten: lädt die Termine, blättert und öffnet die Dialoge.
 * Am Handy steht statt des Rasters eine Liste. Datum, Ansicht und Person stehen in der Adresse.
 */
@Component({
  selector: 'app-kalender',
  imports: [
    Kopfleiste,
    TPipe,
    Monat,
    Raster,
    TerminListe,
    LucideChevronLeft,
    LucideChevronRight,
    LucideFileDown,
  ],
  templateUrl: './kalender.html',
  styleUrl: './kalender.css',
})
export class Kalender {
  private readonly router = inject(Router);
  private readonly sprache = inject(SpracheService);
  private readonly aktionen = inject(TerminAktionen);
  private readonly termineService = inject(TerminService);
  private readonly dienstplan = inject(DienstplanService);
  private readonly druck = inject(DruckService);

  // Aus der Adresse, z. B. /kalender?ansicht=woche&datum=10.12.2026&berater=Defne%20Duru
  readonly datum = input<string>();
  readonly ansicht = input<string>();
  readonly berater = input<string>();

  protected readonly icon = LucideCalendarDays;
  protected readonly alleBerater = BERATER;
  protected readonly ansichten: { wert: Ansicht; text: string }[] = [
    { wert: 'tag', text: 'Tag' },
    { wert: 'woche', text: 'Woche' },
    { wert: 'monat', text: 'Monat' },
    { wert: 'liste', text: 'Liste' },
  ];

  protected readonly modus = computed(
    (): Ansicht => this.ansichten.find((a) => a.wert === this.ansicht())?.wert ?? 'tag',
  );
  /** Zeigt außer am Tag nur Termine dieser Person. null heißt „Allgemein“, also alle Termine. */
  protected readonly person = computed(() => BERATER.find((b) => b === this.berater()) ?? null);
  /** Am Tag stehen alle Personen nebeneinander, dort gilt der Filter nicht. */
  private readonly gefiltert = computed(() => (this.modus() === 'tag' ? null : this.person()));
  /** Der gewählte Tag. Auch Montag und Sonntag, denn Mitarbeiter:innen können dort Termine eintragen. */
  protected readonly tag = computed(() => tagAus(this.datum()));
  /** Alle Tage, für die Termine geladen werden. */
  private readonly tage = computed((): string[] => {
    switch (this.modus()) {
      case 'tag':
        return [this.tag()];
      case 'woche':
        return ganzeWoche(this.tag());
      case 'liste':
        return Array.from({ length: LISTENTAGE }, (_, i) => plusTage(this.tag(), i));
      case 'monat':
        return monatsraster(this.tag());
    }
  });

  /** Am Handy steht bei Tag und Woche die Liste. Aufgebaut wird immer nur eine der beiden. */
  private readonly handy = window.matchMedia('(max-width: 767px)');
  protected readonly schmal = toSignal(
    fromEvent(this.handy, 'change').pipe(map(() => this.handy.matches)),
    { initialValue: this.handy.matches },
  );

  // ---------- Daten ----------

  /** Wird nach jeder Änderung neu gesetzt, damit die Termine neu geladen werden. */
  private readonly stand = signal(0);
  private readonly abfrage = computed(() => ({ tage: this.tage(), stand: this.stand() }));
  private readonly geladen = toSignal(
    toObservable(this.abfrage).pipe(
      switchMap(({ tage }) => {
        const [von, bis] = [tage[0], tage.at(-1)!];
        return forkJoin({
          termine: this.termineService.list(von, bis, true),
          plaene: this.dienstplan.list(von, bis),
        }).pipe(map((daten) => ({ ...daten, tage })));
      }),
    ),
    { initialValue: { termine: [] as Termin[], plaene: [] as Tagesplan[], tage: [] as string[] } },
  );
  /** Beim Blättern sind kurz noch die Termine des alten Zeitraums da. */
  protected readonly laedt = computed(() => this.geladen().tage !== this.tage());
  /**
   * Die Tage auf dem Bildschirm. In der Woche fehlen Montag und Sonntag, solange dort niemand einen
   * Termin hat. Das hängt nicht vom Filter ab, sonst sprängen die Spalten beim Wechsel der Person.
   * Beim Blättern bleibt die alte Woche stehen, bis die neue mit ihren Terminen geladen ist.
   */
  protected readonly gezeigteTage = computed(() => {
    if (this.modus() !== 'woche') return this.tage();
    const { tage, termine } = this.geladen();
    const woche = tage.length === 7 ? tage : this.tage();
    return wochentageMitTermin(woche, termine);
  });

  protected readonly zeitraum = computed(() => {
    const tage = this.gezeigteTage();
    if (this.modus() === 'tag') return this.sprache.tagLang(this.tag());
    if (this.modus() === 'monat') return this.sprache.monatJahr(this.tag());
    // Zwei Monate ausgeschrieben wären zu lang für die Zeile.
    if (this.modus() === 'liste') return `${tage[0]} – ${tage.at(-1)}`;
    return this.sprache.spanne(tage[0], tage.at(-1)!);
  });

  protected readonly plaene = computed(() => this.geladen().plaene);
  protected readonly leistungen = toSignal(inject(LeistungService).list(), { initialValue: [] });

  /** Mit abgesagten Terminen, für die Liste. */
  protected readonly alleTermine = computed(() => {
    const person = this.gefiltert();
    return this.geladen().termine.filter((t) => !person || t.berater === person);
  });
  protected readonly geplante = computed(() =>
    this.alleTermine().filter((t) => t.status === 'Geplant'),
  );

  protected readonly anzahl = computed((): Text => {
    const monat = this.tag().slice(3);
    const n = this.geplante().filter(
      (t) => this.modus() !== 'monat' || t.datum.endsWith(monat),
    ).length;
    return { satz: n === 1 ? 'anzahlTermineEins' : 'anzahlTermine', werte: { n } };
  });

  // ---------- PDF ----------

  /** Öffnet den Druckdialog mit genau dem, was gerade gewählt ist. Dort gibt es „Als PDF speichern“. */
  protected alsPdf(): void {
    const imMonat = this.modus() === 'monat';
    const monat = this.tag().slice(3);
    const tage = this.gezeigteTage().filter((datum) => !imMonat || datum.endsWith(monat));
    const person = this.gefiltert();
    const auszug: Terminauszug = {
      zeitraum: this.zeitraum(),
      person,
      tage,
      nurBelegte: imMonat || this.modus() === 'liste',
      termine: this.geplante().filter((t) => tage.includes(t.datum)),
      plaene: this.plaene(),
      leistungen: this.leistungen(),
    };
    const von = tage[0];
    const bis = tage.at(-1)!;
    const titel = [this.sprache.t('Termine'), von === bis ? von : `${von} – ${bis}`, person];
    this.druck.druckeBlatt(Terminblatt, { auszug }, titel.filter(Boolean).join(' '));
  }

  // ---------- Bewegen ----------

  protected blaettern(richtung: 1 | -1): void {
    this.zeige({ datum: this.ziel(richtung) });
  }

  private ziel(richtung: 1 | -1): string {
    const tag = this.tag();
    switch (this.modus()) {
      case 'tag':
        return plusTage(tag, richtung);
      case 'woche':
        return plusTage(tag, 7 * richtung);
      case 'liste':
        return plusTage(tag, LISTENTAGE * richtung);
      case 'monat': {
        const d = parseDatum(tag)!;
        return formatDatum(new Date(d.getFullYear(), d.getMonth() + richtung, 1));
      }
    }
  }

  protected zuHeute(): void {
    this.zeige({ datum: null });
  }

  protected zeige(werte: {
    datum?: string | null;
    ansicht?: Ansicht;
    berater?: string | null;
  }): void {
    this.router.navigate(['/kalender'], {
      queryParams: werte,
      queryParamsHandling: 'merge',
      replaceUrl: true,
      scroll: 'manual',
    });
  }

  protected oeffneTag(datum: string): void {
    this.zeige({ datum, ansicht: 'tag' });
  }

  // ---------- Termine ----------

  /** Neue Termine stehen zuerst auf dem gezeigten Tag und bei der gewählten Person. */
  protected readonly terminVorgabe = computed((): Partial<NeuerTermin> => {
    const vorbei = sortierwert(this.tag()) < sortierwert(heute());
    const tag = vorbei ? heute() : this.tag();
    // Nur wer den Tag selbst vor sich hat, meint auch einen Montag oder Sonntag.
    const datum = this.modus() === 'tag' ? tag : oeffnungstagAus(tag);
    return { datum, berater: this.gefiltert() };
  });

  protected anlegen(vorgabe: Partial<NeuerTermin>): void {
    const { datum, berater } = this.terminVorgabe();
    this.aktionen
      .anlegen({ datum, ...vorgabe, berater: vorgabe.berater ?? berater })
      .subscribe(() => this.neuLaden());
  }

  protected bearbeiten(termin: Termin): void {
    this.aktionen.bearbeiten(termin).subscribe(() => this.neuLaden());
  }

  protected neuLaden(): void {
    this.stand.update((n) => n + 1);
  }
}
