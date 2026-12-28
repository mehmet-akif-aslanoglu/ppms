import { Injectable, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { EMPTY, Observable, filter, finalize, map, switchMap, tap } from 'rxjs';
import { sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { NeuerTermin, Termin } from '../../core/models';
import { LeistungService, TerminService } from '../../core/services';
import { SpracheService } from '../../i18n/sprache.service';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { TermineGeaendert } from '../../shared/termine-geaendert';
import { tagText } from './tagtext';
import { TerminDialog, TerminDialogDaten, TerminDialogErgebnis } from './termin-dialog';

/** Ändert sich davon etwas, lässt es sich zurücknehmen. */
const WICHTIG: (keyof NeuerTermin)[] = [
  'datum',
  'von',
  'dauer',
  'leistungId',
  'beraterId',
  'mitgliedNr',
  'name',
];

/** Termine anlegen, ändern und absagen: gleich im Kalender und beim Mitglied. */
@Injectable({ providedIn: 'root' })
export class TerminAktionen {
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);
  private readonly leistungen = inject(LeistungService);
  private readonly termine = inject(TerminService);
  private readonly geaendert = inject(TermineGeaendert);

  /** Liefert den Termin, sobald er gespeichert ist, und nichts, wenn abgebrochen wurde. */
  anlegen(vorgabe: Partial<NeuerTermin>): Observable<Termin> {
    return this.oeffne({ vorgabe }, 'Termin anlegen').pipe(
      filter((ergebnis) => ergebnis !== 'absagen'),
      map(({ termin }) => termin),
      tap((termin) => this.meldeGespeichert(termin)),
    );
  }

  /** Liefert den geänderten oder abgesagten Termin. */
  bearbeiten(termin: Termin): Observable<Termin> {
    return this.oeffne({ termin }, 'Termin bearbeiten').pipe(
      switchMap((ergebnis) => {
        if (ergebnis === 'absagen') return this.absagen(termin);
        const { termin: neu, anwesenheitGeaendert } = ergebnis;
        // Beim Verschieben löscht der Server „Erschienen“. Das käme nicht zurück.
        const eingetragen = !!termin.anwesenheit || anwesenheitGeaendert;
        const vorbei = sortierwert(termin.datum) < sortierwert(heute());
        const anders = WICHTIG.some((feld) => termin[feld] !== neu[feld]);
        this.meldeGespeichert(neu, anders && !eingetragen && !vorbei ? termin : undefined);
        return [neu];
      }),
    );
  }

  /** Mit `alt` lässt sich die Änderung zurücknehmen. */
  private meldeGespeichert(neu: Termin, alt?: Termin): void {
    const werte = { tag: tagText(this.sprache, neu.datum), zeit: neu.von, name: neu.name };
    this.meldung.zeige(
      { satz: 'terminGespeichert', werte },
      'erfolg',
      alt && { text: 'Rückgängig', tun: () => this.nimmZurueck(neu, alt) },
    );
  }

  private nimmZurueck(neu: Termin, alt: Termin): void {
    const { id, berater, status, anwesenheit, ...werte } = alt;
    this.termine
      .update(neu, werte)
      // Auch nach einem Fehler: Dann steht danach der neue Stand da.
      .pipe(finalize(() => this.geaendert.melde()))
      .subscribe((termin) => {
        if (termin) this.meldung.zeige('Änderung zurückgenommen');
        else this.meldung.zeige('Diese Zeit wurde gerade vergeben', 'hinweis');
      });
  }

  private absagen(termin: Termin): Observable<Termin> {
    const frage: Rueckfrage = {
      titel: 'Termin absagen?',
      text: {
        satz: 'absagenFrage',
        werte: {
          name: termin.name,
          datum: tagText(this.sprache, termin.datum),
          zeit: termin.von,
        },
      },
      knopf: 'Termin absagen',
      // Auf Türkisch hießen sonst beide Knöpfe „iptal“.
      abbrechen: 'Zurück',
    };
    return this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        data: frage,
        ariaLabel: this.sprache.t(frage.titel),
      })
      .closed.pipe(
        switchMap((ja) => (ja ? this.termine.absagen(termin) : EMPTY)),
        filter((abgesagt): abgesagt is Termin => {
          if (abgesagt) return true;
          this.meldung.zeige(
            'Der Termin wurde inzwischen geändert und ist nicht abgesagt. Bitte noch einmal ansehen.',
            'hinweis',
          );
          return false;
        }),
        tap(() => this.meldung.zeige('Termin abgesagt')),
      );
  }

  private oeffne(
    daten: Omit<TerminDialogDaten, 'leistungen'>,
    titel: string,
  ): Observable<TerminDialogErgebnis> {
    return this.leistungen.list().pipe(
      switchMap(
        (leistungen) =>
          this.dialog.open<TerminDialogErgebnis, TerminDialogDaten>(TerminDialog, {
            ...DIALOG,
            data: { ...daten, leistungen },
            ariaLabel: this.sprache.t(titel),
          }).closed,
      ),
      filter((ergebnis) => ergebnis !== undefined),
    );
  }
}
