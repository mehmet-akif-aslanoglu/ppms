import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { LucideListTodo, LucidePlus } from '@lucide/angular';
import { EMPTY, catchError, combineLatest, finalize, of, switchMap } from 'rxjs';
import { Aufgabe } from '../../core/models';
import { AufgabenService, AuthService, PRO_SEITE } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { Kopfleiste } from '../../layout/kopfleiste';
import { AufgabeZeile } from '../../shared/aufgabe-zeile';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { Blaettern } from '../../shared/blaettern';
import { MeldungService } from '../../shared/meldung';
import { AufgabeOeffner } from './aufgabe-oeffner';

type Filter = 'offen' | 'meine' | 'erledigt';

/** Was zu tun ist: schnell eintragen, abhaken, nachsehen, was schon erledigt ist. */
@Component({
  selector: 'app-aufgaben',
  imports: [
    ReactiveFormsModule,
    Kopfleiste,
    AufgabeZeile,
    Blaettern,
    TPipe,
    LucideListTodo,
    LucidePlus,
  ],
  templateUrl: './aufgaben.html',
  styleUrl: './aufgaben.css',
})
export class Aufgaben {
  private readonly aufgaben = inject(AufgabenService);
  private readonly sitzung = inject(AuthService).sitzung;
  private readonly meldung = inject(MeldungService);
  private readonly oeffner = inject(AufgabeOeffner);
  protected readonly stand = inject(AufgabenStand);

  protected readonly icon = LucideListTodo;
  protected readonly filterWahl: { wert: Filter; text: string }[] = [
    { wert: 'offen', text: 'Offen' },
    { wert: 'meine', text: 'Meine' },
    { wert: 'erledigt', text: 'Erledigt' },
  ];
  protected readonly filter = signal<Filter>('offen');
  protected readonly neu = new FormControl('', { nonNullable: true });
  private speichert = false;

  private readonly seite = signal(1);
  /** Nur geladen, solange „Erledigt“ gewählt ist. */
  private readonly erledigte = toSignal(
    combineLatest([
      toObservable(this.filter),
      toObservable(this.seite),
      this.stand.aenderungen,
    ]).pipe(
      switchMap(
        ([filter, seite]) =>
          filter === 'erledigt'
            ? this.aufgaben.erledigte(seite).pipe(catchError(() => EMPTY))
            : of(undefined), // Damit beim nächsten Mal nicht kurz die alte Liste erscheint.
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

  /** Nur mit dem Text, für alle und ohne Datum. */
  protected anlegen(): void {
    const eingabe = this.neu.value;
    const text = eingabe.trim();
    if (!text) return;
    // Ein zweites Enter, während noch gespeichert wird, legt nichts doppelt an.
    if (this.speichert) return;
    this.speichert = true;
    this.aufgaben
      .create({ text, notiz: '', fuerId: '', bis: '', mitgliedNr: '' })
      .pipe(finalize(() => (this.speichert = false)))
      .subscribe(() => {
        if (this.neu.value === eingabe) this.neu.reset();
        this.stand.neuLaden();
        this.meldung.zeige('Aufgabe gespeichert');
      });
  }

  protected async mitDetails(): Promise<void> {
    if (await this.oeffner.oeffne({ text: this.neu.value.trim() })) this.neu.reset();
  }

  protected bearbeiten(aufgabe: Aufgabe): void {
    this.oeffner.oeffne({ aufgabe });
  }
}
