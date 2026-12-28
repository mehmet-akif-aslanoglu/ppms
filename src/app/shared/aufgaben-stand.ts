import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  Observable,
  catchError,
  defaultIfEmpty,
  interval,
  map,
  merge,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { sortierwert } from '../core/datum';
import { heute } from '../core/heute';
import { Aufgabe } from '../core/models';
import { AufgabenService, AuthService } from '../core/services';
import { MeldungService } from './meldung';

/** So oft wird nachgesehen, was andere inzwischen eingetragen oder abgehakt haben. */
const JEDE_MINUTE = 60_000;

/**
 * Die offenen Aufgaben für Menü, Übersicht und die Seite „Aufgaben“, damit alle drei
 * denselben Stand zeigen. Beim Abmelden ist alles weg.
 */
@Injectable({ providedIn: 'root' })
export class AufgabenStand {
  private readonly aufgaben = inject(AufgabenService);
  private readonly sitzung = inject(AuthService).sitzung;
  private readonly meldung = inject(MeldungService);
  private readonly stand = new BehaviorSubject<void>(undefined);
  /** Meldet sich, sobald neu geladen werden soll. */
  readonly aenderungen = this.stand.asObservable();

  readonly darf = computed(() => this.sitzung()?.rechte.includes('aufgaben') ?? false);

  private readonly _offene = signal<Aufgabe[] | undefined>(undefined);
  /** undefined, solange geladen wird. */
  readonly offene = this._offene.asReadonly();
  private readonly _fehlt = signal(false);
  /** Es ließ sich noch nie laden. */
  readonly fehlt = computed(() => this._fehlt() && !this.offene());

  /** Heute fällig oder überfällig, für mich oder für alle. */
  readonly faellig = computed(() => {
    const ich = this.sitzung()?.id;
    const bisHeute = sortierwert(heute());
    return (this.offene() ?? []).filter(
      (a) => a.bis && sortierwert(a.bis) <= bisHeute && (!a.fuerId || a.fuerId === ich),
    );
  });

  constructor() {
    toObservable(this.sitzung)
      .pipe(
        switchMap(() =>
          this.darf()
            ? merge(
                this.stand.pipe(map(() => false)),
                interval(JEDE_MINUTE).pipe(map(() => true)),
              ).pipe(
                switchMap((leise) =>
                  this.aufgaben.offene(leise).pipe(
                    // Ein fehlgeschlagener Aufruf endet ohne Wert.
                    defaultIfEmpty(null),
                    catchError(() => of(null)),
                  ),
                ),
              )
            : of(undefined),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((alle) => {
        this._fehlt.set(alle === null);
        // Bei einem Ausfall bleiben die alten Daten stehen, bis es wieder klappt.
        if (alle !== null) this._offene.set(alle);
      });
  }

  /** Eigene Aufgaben und mit dem Recht „fremdes_loeschen“ alle. Der Server prüft es noch einmal. */
  darfLoeschen(aufgabe: Aufgabe): boolean {
    const sitzung = this.sitzung();
    return (
      !!sitzung &&
      (aufgabe.angelegtVonId === sitzung.id || sitzung.rechte.includes('fremdes_loeschen'))
    );
  }

  /** Abhaken oder wieder öffnen. Nach dem Abhaken lässt es sich gleich zurücknehmen. */
  erledige(aufgabe: Aufgabe, erledigt: boolean): Observable<Aufgabe> {
    return this.aufgaben.erledigen(aufgabe.id, erledigt).pipe(
      tap((neu) => {
        // Sofort, nicht erst nach dem Neuladen.
        this._offene.update((alle) => {
          const andere = alle?.filter((a) => a.id !== neu.id);
          return andere && (erledigt ? andere : [...andere, neu]);
        });
        this.neuLaden();
        if (!erledigt) {
          this.meldung.zeige('Aufgabe wieder offen');
          return;
        }
        this.meldung.zeige('Aufgabe erledigt', 'erfolg', {
          text: 'Rückgängig',
          tun: () => this.erledige(neu, false).subscribe(),
        });
      }),
    );
  }

  neuLaden(): void {
    this.stand.next();
  }
}
