import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  EMPTY,
  Observable,
  catchError,
  defaultIfEmpty,
  filter,
  interval,
  map,
  merge,
  of,
  switchMap,
  tap,
  throwIfEmpty,
} from 'rxjs';
import { Nachricht, NachrichtInhalt, Unterhaltung } from '../core/models';
import { AuthService, NachrichtenService } from '../core/services';
import { MeldungService } from './meldung';

/** So oft wird nach neuen Nachrichten gefragt. */
const ALLE_30_SEKUNDEN = 30_000;

/**
 * Die Unterhaltungen für Menü, Tab-Leiste, Übersicht und die Seite „Nachrichten“,
 * dazu was beim Wechsel der Seite erhalten bleiben soll. Beim Abmelden ist alles weg.
 */
@Injectable({ providedIn: 'root' })
export class NachrichtenStand {
  private readonly nachrichten = inject(NachrichtenService);
  private readonly sitzung = inject(AuthService).sitzung;
  private readonly meldung = inject(MeldungService);
  private readonly stand = new BehaviorSubject<void>(undefined);

  private readonly _unterhaltungen = signal<Unterhaltung[] | undefined>(undefined);
  /** undefined, solange geladen wird. */
  readonly unterhaltungen = this._unterhaltungen.asReadonly();
  private readonly _fehlt = signal(false);
  /** Es ließ sich noch nie laden. */
  readonly fehlt = computed(() => this._fehlt() && !this.unterhaltungen());

  readonly ungelesen = computed(() =>
    (this.unterhaltungen() ?? []).reduce((summe, u) => summe + u.ungelesen, 0),
  );

  private readonly _entwuerfe = signal<ReadonlyMap<string, NachrichtInhalt>>(new Map());
  /** Angefangene Nachrichten, nach Unterhaltung. Leere sind nicht dabei. */
  readonly entwuerfe = this._entwuerfe.asReadonly();
  /** Konnten nicht gesendet werden. Das Eingabefeld der Unterhaltung nimmt sie wieder auf. */
  readonly gescheitert = signal<{ unterhaltung: string; inhalt: NachrichtInhalt }[]>([]);
  /** Zuletzt im Chat kopiert. So bleiben Termine und Mitglieder beim Einfügen erhalten. */
  kopiert: { klartext: string; inhalt: NachrichtInhalt } | null = null;
  readonly listeAusgeblendet = signal(false);

  constructor() {
    // Was sich von selbst wiederholt, meldet bei einem Ausfall nichts, und ein verdeckter Tab fragt nicht.
    const anstoss = merge(
      this.stand.pipe(map(() => false)),
      interval(ALLE_30_SEKUNDEN).pipe(
        filter(() => document.visibilityState === 'visible'),
        map(() => true),
      ),
    );
    toObservable(this.sitzung)
      .pipe(
        switchMap((sitzung) =>
          sitzung
            ? anstoss.pipe(
                switchMap((leise) =>
                  this.nachrichten.unterhaltungen(leise).pipe(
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
        if (alle !== null) this._unterhaltungen.set(alle);
      });

    effect(() => {
      if (this.sitzung()) return;
      this._entwuerfe.set(new Map());
      this.kopiert = null;
      this.gescheitert.set([]);
      this.listeAusgeblendet.set(false);
    });
  }

  /** Ohne Text oder mit null ist der Entwurf weg. */
  merkeEntwurf(unterhaltung: string, inhalt: NachrichtInhalt | null): void {
    this._entwuerfe.update((alle) => {
      const neu = new Map(alle);
      if (inhalt?.text) neu.set(unterhaltung, inhalt);
      else neu.delete(unterhaltung);
      return neu;
    });
  }

  /** Schlägt das Senden fehl, geht der Text nicht verloren, auch wenn man inzwischen woanders ist. */
  senden(unterhaltung: string, inhalt: NachrichtInhalt): Observable<Nachricht> {
    const sitzung = this.sitzung();
    const verweise = inhalt.verweise.map(({ art, id }) => ({ art, id }));
    return this.nachrichten.senden(unterhaltung, { text: inhalt.text, verweise }).pipe(
      // Ein fehlgeschlagener HTTP-Aufruf endet ohne Wert. Der Text darf trotzdem nicht verloren gehen.
      throwIfEmpty(),
      tap(() => this.neuLaden()),
      catchError(() => {
        // Nach dem Abmelden darf nichts mehr davon im Speicher landen.
        if (sitzung && this.sitzung() === sitzung) {
          this.gescheitert.update((alle) => [...alle, { unterhaltung, inhalt }]);
          this.meldung.zeige('Senden fehlgeschlagen. Bitte noch einmal versuchen.', 'hinweis');
        }
        return EMPTY;
      }),
    );
  }

  /** Eine neue Unterhaltung ist sofort da, nicht erst nach dem nächsten Laden. */
  nimmAuf(neu: Unterhaltung): void {
    this._unterhaltungen.update((alle = []) =>
      alle.some((u) => u.id === neu.id) ? alle : [neu, ...alle],
    );
    this.neuLaden();
  }

  neuLaden(): void {
    this.stand.next();
  }
}
