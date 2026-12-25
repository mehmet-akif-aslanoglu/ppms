import { Injectable, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { EMPTY, Observable, filter, switchMap, tap } from 'rxjs';
import { NeuerTermin, Termin } from '../../core/models';
import { LeistungService, TerminService } from '../../core/services';
import { SpracheService } from '../../i18n/sprache.service';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { TerminDialog, TerminDialogDaten, TerminDialogErgebnis } from './termin-dialog';

/** Termine anlegen, ändern und absagen: gleich im Kalender und beim Mitglied. */
@Injectable({ providedIn: 'root' })
export class TerminAktionen {
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);
  private readonly leistungen = inject(LeistungService);
  private readonly termine = inject(TerminService);

  /** Liefert den Termin, sobald er gespeichert ist, und nichts, wenn abgebrochen wurde. */
  anlegen(vorgabe: Partial<NeuerTermin>): Observable<Termin> {
    return this.oeffne({ vorgabe }, 'Termin anlegen').pipe(
      filter((ergebnis) => ergebnis !== 'absagen'),
      tap(() => this.meldung.zeige('Termin gespeichert')),
    );
  }

  /** Liefert den geänderten oder abgesagten Termin. */
  bearbeiten(termin: Termin): Observable<Termin> {
    return this.oeffne({ termin }, 'Termin bearbeiten').pipe(
      switchMap((ergebnis) => {
        if (ergebnis === 'absagen') return this.absagen(termin);
        this.meldung.zeige('Termin gespeichert');
        return [ergebnis];
      }),
    );
  }

  private absagen(termin: Termin): Observable<Termin> {
    const frage: Rueckfrage = {
      titel: 'Termin absagen?',
      text: {
        satz: 'absagenFrage',
        werte: { name: termin.name, datum: termin.datum, zeit: termin.von },
      },
      knopf: 'Termin absagen',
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
