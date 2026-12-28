import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Subject, catchError, concatMap, defaultIfEmpty, map, of, switchMap, tap } from 'rxjs';
import { pruefeDatei } from '../../core/dateien';
import { AuthService, DateienService } from '../../core/services';
import { MeldungService } from '../../shared/meldung';

export interface Abgelehnt {
  name: string;
  grund: string;
}

/**
 * Schickt eine Datei nach der anderen. Gehört nicht zur Seite, damit es weiterläuft,
 * während man in einen anderen Ordner wechselt. Beim Abmelden ist alles weg.
 */
@Injectable({ providedIn: 'root' })
export class Hochladen {
  private readonly dateien = inject(DateienService);
  private readonly meldung = inject(MeldungService);
  private readonly schlange = new Subject<{ ordnerId: string; datei: File }>();
  private readonly sitzung = inject(AuthService).sitzung;
  private readonly person = computed(() => this.sitzung()?.id);
  private gescheitert = false;

  /** null, wenn gerade nichts läuft. */
  readonly stand = signal<{ fertig: number; gesamt: number } | null>(null);
  readonly abgelehnt = signal<Abgelehnt[]>([]);
  /** Zählt jede angekommene Datei, damit die Liste neu geladen wird. */
  readonly angekommen = signal(0);

  constructor() {
    toObservable(this.person)
      .pipe(
        // Bei einer anderen Person bricht ab, was noch wartet.
        tap(() => this.leere()),
        switchMap(() => this.schlange.pipe(concatMap((auftrag) => this.schicke(auftrag)))),
      )
      .subscribe();
  }

  starte(ordnerId: string, gewaehlt: File[]): void {
    const geprueft = gewaehlt.map((datei) => ({ datei, grund: pruefeDatei(datei) }));
    const passend = geprueft.filter((g) => !g.grund).map((g) => g.datei);
    const falsch = geprueft
      .filter((g) => g.grund)
      .map(({ datei, grund }) => ({ name: datei.name, grund }));
    this.abgelehnt.update((bisher) => (this.stand() ? [...bisher, ...falsch] : falsch));
    if (!passend.length) return;
    this.stand.update((s) => ({
      fertig: s?.fertig ?? 0,
      gesamt: (s?.gesamt ?? 0) + passend.length,
    }));
    for (const datei of passend) this.schlange.next({ ordnerId, datei });
  }

  private schicke({ ordnerId, datei }: { ordnerId: string; datei: File }) {
    return this.dateien.hochladen(ordnerId, datei).pipe(
      map(() => ''),
      // Ohne Wert hat es nicht geklappt, den Grund zeigt dann schon die Meldung.
      defaultIfEmpty('Nicht hochgeladen'),
      catchError((fehler: Error) => of(fehler.message)),
      tap((grund) => this.erledigt(datei, grund)),
    );
  }

  private leere(): void {
    this.stand.set(null);
    this.abgelehnt.set([]);
    this.gescheitert = false;
  }

  /** `grund` ist leer, wenn die Datei angekommen ist. */
  private erledigt(datei: File, grund: string): void {
    if (grund) {
      this.gescheitert = true;
      this.abgelehnt.update((a) => [...a, { name: datei.name, grund }]);
    } else {
      this.angekommen.update((n) => n + 1);
    }
    const { fertig, gesamt } = this.stand()!;
    if (fertig + 1 < gesamt) {
      this.stand.set({ fertig: fertig + 1, gesamt });
      return;
    }
    this.stand.set(null);
    // Sonst würde es den Grund eines Fehlers überdecken.
    if (!this.gescheitert) {
      this.meldung.zeige({
        satz: gesamt === 1 ? 'dateienHochgeladenEins' : 'dateienHochgeladen',
        werte: { n: gesamt },
      });
    }
    this.gescheitert = false;
  }
}
