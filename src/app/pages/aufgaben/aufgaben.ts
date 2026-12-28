import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { LucideListTodo, LucidePlus } from '@lucide/angular';
import { catchError, combineLatest, defaultIfEmpty, of, scan, switchMap } from 'rxjs';
import { Aufgabe } from '../../core/models';
import { AufgabenService, AuthService, ErledigteAufgaben, PRO_SEITE } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { Kopfleiste } from '../../layout/kopfleiste';
import { AufgabeZeile } from '../../shared/aufgabe-zeile';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { Blaettern } from '../../shared/blaettern';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
import { AufgabeOeffner } from './aufgabe-oeffner';
import { zeilenFokus } from './zeilen-fokus';

type Filter = 'offen' | 'meine' | 'erledigt';

/** Was zu tun ist: eintragen, abhaken, löschen, nachsehen, was schon erledigt ist. */
@Component({
  selector: 'app-aufgaben',
  imports: [Kopfleiste, AufgabeZeile, Blaettern, Ladefehler, Laedt, TPipe, LucidePlus],
  templateUrl: './aufgaben.html',
  styleUrl: './aufgaben.css',
})
export class Aufgaben {
  private readonly aufgaben = inject(AufgabenService);
  private readonly sitzung = inject(AuthService).sitzung;
  protected readonly oeffner = inject(AufgabeOeffner);
  protected readonly stand = inject(AufgabenStand);

  protected readonly icon = LucideListTodo;
  protected readonly filterWahl: { wert: Filter; text: string }[] = [
    { wert: 'offen', text: 'Alle offenen' },
    { wert: 'meine', text: 'Für mich' },
    { wert: 'erledigt', text: 'Erledigt' },
  ];
  protected readonly filter = signal<Filter>('offen');

  private readonly seite = signal(1);
  /** Nur geladen, solange „Erledigt“ gewählt ist. null, wenn es sich noch nie laden ließ. */
  private readonly erledigte = toSignal(
    combineLatest([
      toObservable(this.filter),
      toObservable(this.seite),
      this.stand.aenderungen,
    ]).pipe(
      switchMap(
        ([filter, seite]) =>
          filter === 'erledigt'
            ? this.aufgaben.erledigte(seite).pipe(
                // Ein fehlgeschlagener Aufruf endet ohne Wert.
                defaultIfEmpty(null),
                catchError(() => of(null)),
              )
            : of(undefined), // Damit beim nächsten Mal nicht kurz die alte Liste erscheint.
      ),
      // Bei einem Ausfall bleibt stehen, was schon da war.
      scan(
        (bisher: ErledigteAufgaben | null | undefined, neu) =>
          neu === null ? (bisher ?? null) : neu,
        undefined,
      ),
    ),
  );
  protected readonly aktuelleSeite = computed(() => this.erledigte()?.seite ?? 1);
  protected readonly seiten = computed(() =>
    Math.ceil((this.erledigte()?.anzahl ?? 0) / PRO_SEITE),
  );

  /** undefined, solange geladen wird. */
  protected readonly liste = computed((): Aufgabe[] | undefined => {
    if (this.filter() === 'erledigt') return this.erledigte()?.aufgaben;
    const offene = this.stand.offene();
    if (this.filter() === 'offen') return offene;
    const ich = this.sitzung()?.id;
    return offene?.filter((a) => !a.fuerId || a.fuerId === ich);
  });

  protected readonly fehlt = computed(() =>
    this.filter() === 'erledigt' ? this.erledigte() === null : this.stand.fehlt(),
  );

  protected readonly merkeZeile = zeilenFokus(
    computed(() => this.liste()?.map((a) => a.id) ?? []),
    'app-aufgabe-zeile .text',
  );

  protected readonly leer = computed(
    () =>
      ({
        offen: 'Keine offenen Aufgaben. Schön!',
        meine: 'Für dich ist gerade nichts offen',
        erledigt: 'Noch nichts erledigt',
      })[this.filter()],
  );

  protected waehle(filter: Filter): void {
    this.filter.set(filter);
    this.seite.set(1);
  }

  protected blaettere(seite: number): void {
    this.seite.set(seite);
  }

  protected async bearbeite(aufgabe: Aufgabe, stelle: number): Promise<void> {
    // Im Dialog lässt sich die Aufgabe auch löschen.
    if (await this.oeffner.oeffne({ aufgabe })) this.merkeZeile(aufgabe.id, stelle);
  }
}
