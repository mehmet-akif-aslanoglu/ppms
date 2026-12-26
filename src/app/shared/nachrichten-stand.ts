import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  EMPTY,
  Observable,
  catchError,
  defaultIfEmpty,
  interval,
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
  private readonly _ausfall = signal(false);
  /** Das letzte Laden ist fehlgeschlagen. */
  readonly ausfall = this._ausfall.asReadonly();

  readonly ungelesen = computed(() =>
    (this.unterhaltungen() ?? []).reduce((summe, u) => summe + u.ungelesen, 0),
  );

  /** Angefangene Nachrichten, nach Unterhaltung. */
  readonly entwuerfe = new Map<string, NachrichtInhalt>();
  /** Konnten nicht gesendet werden. Das Eingabefeld der Unterhaltung nimmt sie wieder auf. */
  readonly gescheitert = signal<{ unterhaltung: string; inhalt: NachrichtInhalt }[]>([]);
  /** Zuletzt im Chat kopiert. So bleiben Termine und Mitglieder beim Einfügen erhalten. */
  kopiert: { klartext: string; inhalt: NachrichtInhalt } | null = null;
  readonly listeAusgeblendet = signal(false);

  constructor() {
    toObservable(this.sitzung)
      .pipe(
        switchMap((sitzung) =>
          sitzung
            ? merge(this.stand, interval(ALLE_30_SEKUNDEN)).pipe(
                switchMap(() =>
                  this.nachrichten.unterhaltungen().pipe(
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
        this._ausfall.set(alle === null);
        // Bei einem Ausfall bleiben die alten Daten stehen, bis es wieder klappt.
        if (alle !== null) this._unterhaltungen.set(alle);
      });

    effect(() => {
      if (this.sitzung()) return;
      this.entwuerfe.clear();
      this.kopiert = null;
      this.gescheitert.set([]);
      this.listeAusgeblendet.set(false);
    });
  }

  /** Schlägt das Senden fehl, geht der Text nicht verloren, auch wenn man inzwischen woanders ist. */
  senden(unterhaltung: string, inhalt: NachrichtInhalt): Observable<Nachricht> {
    const person = this.sitzung()?.id;
    const verweise = inhalt.verweise.map(({ art, id }) => ({ art, id }));
    return this.nachrichten.senden(unterhaltung, { text: inhalt.text, verweise }).pipe(
      // Mit Backend endet eine gescheiterte Anfrage ohne Wert, ohne Fehler.
      throwIfEmpty(),
      tap(() => this.neuLaden()),
      catchError(() => {
        // Nach dem Abmelden darf nichts mehr davon im Speicher landen.
        // Verglichen wird die id: Nach einer abgelaufenen Anmeldung ist die Sitzung neu.
        if (person && this.sitzung()?.id === person) {
          this.gescheitert.update((alle) => [...alle, { unterhaltung, inhalt }]);
          this.meldung.zeige('Senden fehlgeschlagen. Bitte noch einmal versuchen.', 'hinweis');
          // Ging nur die Antwort verloren, sieht man so, dass die Nachricht angekommen ist.
          this.neuLaden();
        }
        return EMPTY;
      }),
    );
  }

  /** Eine neue oder geänderte Unterhaltung ist sofort da, nicht erst nach dem nächsten Laden. */
  nimmAuf(neu: Unterhaltung): void {
    this._unterhaltungen.update((alle = []) =>
      alle.some((u) => u.id === neu.id)
        ? alle.map((u) => (u.id === neu.id ? neu : u))
        : [neu, ...alle],
    );
    this.neuLaden();
  }

  /** Nach dem Verlassen ist die Gruppe sofort weg, samt allem, was darin angefangen war. */
  entferne(id: string): void {
    this._unterhaltungen.update((alle) => alle?.filter((u) => u.id !== id));
    this.entwuerfe.delete(id);
    this.gescheitert.update((alle) => alle.filter((g) => g.unterhaltung !== id));
    this.neuLaden();
  }

  /** Nach „Noch einmal versuchen“. */
  nochmal(): void {
    this._ausfall.set(false);
    this.neuLaden();
  }

  neuLaden(): void {
    this.stand.next();
  }
}
