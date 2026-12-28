import {
  Component,
  Injectable,
  InjectionToken,
  Injector,
  ViewEncapsulation,
  inject,
  signal,
} from '@angular/core';
import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { Observable, filter, finalize } from 'rxjs';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { DIALOG } from '../../shared/dialoge';
import { AuthService, CodeNoetig } from '../services';

/** Lädt die Anwendung neu. Danach ist nichts mehr von vorher im Speicher, „Zurück“ führt nicht dorthin. */
export const NEU_LADEN = new InjectionToken<(pfad: string) => void>('neuLaden', {
  providedIn: 'root',
  factory: () => (pfad) => location.replace(pfad),
});

/** Das Fenster nach einer abgelaufenen Anmeldung. Alle Anfragen, die warten, teilen sich eines. */
@Injectable({ providedIn: 'root' })
export class Neuanmeldung {
  private readonly dialog = inject(Dialog);
  private readonly injector = inject(Injector);
  private fenster: DialogRef<boolean> | null = null;

  /** Zählt, wie oft sich dieselbe Person nach einem Ablauf wieder angemeldet hat. */
  stand = 0;

  /**
   * Öffnet das Fenster, wenn es noch nicht offen ist. Liefert einen Wert, sobald sich dieselbe Person
   * wieder angemeldet hat. Bei jemand anderem oder beim Abmelden kommt nie einer: Die alte Anfrage
   * darf nicht mit der neuen Person geschickt werden.
   */
  warte(): Observable<boolean> {
    this.fenster ??= this.oeffne();
    return this.fenster.closed.pipe(filter((gleich): gleich is boolean => gleich === true));
  }

  private oeffne(): DialogRef<boolean> {
    const fenster = this.dialog.open<boolean>(AnmeldungAbgelaufen, {
      ...DIALOG,
      panelClass: ['dialog-fenster', 'anmeldung-fenster'],
      backdropClass: 'anmeldung-hintergrund',
      role: 'alertdialog',
      ariaLabel: this.injector.get(SpracheService).t('Deine Anmeldung ist abgelaufen'),
      // Weder Esc noch ein Klick daneben noch „Zurück“ im Browser schließen es.
      disableClose: true,
      closeOnNavigation: false,
      data: this.injector.get(AuthService).sitzung()!.id,
    });
    // Zuerst angemeldet, läuft also vor den wartenden Anfragen.
    fenster.closed.subscribe(() => {
      this.fenster = null;
      this.stand++;
    });
    return fenster;
  }
}

@Component({
  selector: 'app-anmeldung-abgelaufen',
  imports: [TPipe, SatzPipe],
  // Bewusst ohne app-textfeld: Das Fenster gehört zum Start der Anwendung und soll klein bleiben.
  template: `
    @if (schritt(); as s) {
      <form class="karte" (submit)="$event.preventDefault(); loeseCodeEin(code)">
        <h2>{{ 'Deine Anmeldung ist abgelaufen' | t }}</h2>
        <p role="status">{{ 'codeGeschickt' | satz: { an: s.an } }}</p>
        <div class="feld">
          <label for="neu-code">{{ 'Code' | t }}</label>
          <input
            #code
            id="neu-code"
            class="eingabe"
            inputmode="numeric"
            autocomplete="one-time-code"
            (input)="code.value = ziffernAus(code.value)"
          />
        </div>
        @if (fehler(); as text) {
          <p class="feld-fehler" role="alert">{{ text | t }}</p>
        }
        <div class="knoepfe">
          <button type="button" class="knopf still" (click)="zurueck()">{{ 'Zurück' | t }}</button>
          <button type="button" class="knopf" (click)="neuerCode()">
            {{ 'Neuen Code schicken' | t }}
          </button>
          <button type="submit" class="knopf primaer">{{ 'Anmelden' | t }}</button>
        </div>
      </form>
    } @else {
      <form class="karte" (submit)="$event.preventDefault(); anmelden(name.value, passwort.value)">
        <h2>{{ 'Deine Anmeldung ist abgelaufen' | t }}</h2>
        <p>{{ 'Melde dich neu an, dann geht es hier weiter.' | t }}</p>
        <div class="feld">
          <label for="neu-benutzername">{{ 'Benutzername' | t }}</label>
          <input #name id="neu-benutzername" class="eingabe" autocomplete="username" />
        </div>
        <div class="feld">
          <label for="neu-passwort">{{ 'Passwort' | t }}</label>
          <input
            #passwort
            id="neu-passwort"
            class="eingabe"
            type="password"
            autocomplete="current-password"
          />
        </div>
        @if (fehler(); as text) {
          <p class="feld-fehler" role="alert">{{ text | t }}</p>
        }
        <div class="knoepfe">
          <button type="button" class="knopf still" (click)="abmelden()">
            {{ 'Abmelden' | t }}
          </button>
          <button type="submit" class="knopf primaer">{{ 'Anmelden' | t }}</button>
        </div>
      </form>
    }
  `,
  // Ohne Kapselung, weil die Regeln auch den Rest der Seite betreffen.
  encapsulation: ViewEncapsulation.None,
  styles: `
    app-anmeldung-abgelaufen {
      display: block;
      max-height: calc(100dvh - 32px);
      overflow-y: auto;
    }
    app-anmeldung-abgelaufen form {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
    }
    app-anmeldung-abgelaufen .knoepfe {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
    .cdk-overlay-backdrop.anmeldung-hintergrund {
      background: var(--page);
      opacity: 1;
      transition: none;
    }
    /* Nichts dahinter bleibt zu sehen oder zu bedienen, auch nicht gedruckt. */
    body:has(.anmeldung-hintergrund) > :not(.cdk-overlay-container),
    body:has(.anmeldung-hintergrund) > :not(.cdk-overlay-container) *,
    body:has(.anmeldung-hintergrund) .cdk-overlay-pane:not(.anmeldung-fenster),
    body:has(.anmeldung-hintergrund) .cdk-overlay-pane:not(.anmeldung-fenster) * {
      visibility: hidden !important;
    }
    /* Ein Dialog, der erst danach aufgeht, darf das Fenster nicht verdecken. */
    body:has(.anmeldung-hintergrund) .cdk-overlay-backdrop:not(.anmeldung-hintergrund) {
      display: none;
    }
    /* Meldungen wie „Zu viele Versuche“ bleiben zu sehen. */
    body:has(.anmeldung-hintergrund) app-meldung * {
      visibility: visible !important;
    }
  `,
})
export class AnmeldungAbgelaufen {
  private readonly auth = inject(AuthService);
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly neuLaden = inject(NEU_LADEN);
  /** Wer vorher angemeldet war. */
  private readonly vorher = inject<string>(DIALOG_DATA);

  protected readonly fehler = signal('');
  /** Der zweite Schritt mit Code. Passwort und Vorgang bleiben nur hier im Speicher. */
  protected readonly schritt = signal<
    (CodeNoetig & { benutzername: string; passwort: string }) | null
  >(null);
  private laeuft = false;

  protected readonly ziffernAus = (text: string): string => text.replace(/\s/g, '');

  protected anmelden(benutzername: string, passwort: string): void {
    this.fehler.set(benutzername.trim() && passwort ? '' : 'Bitte ausfüllen');
    if (this.fehler() || this.laeuft) return;
    this.laeuft = true;
    this.auth
      .login(benutzername, passwort)
      .pipe(finalize(() => (this.laeuft = false)))
      .subscribe((ergebnis) => {
        if (ergebnis === 'angemeldet') this.fertig();
        else if (ergebnis === 'falsch') {
          this.zurueck();
          this.fehler.set('Benutzername oder Passwort stimmt nicht');
        } else this.schritt.set({ ...ergebnis, benutzername, passwort });
      });
  }

  protected neuerCode(): void {
    const schritt = this.schritt();
    if (schritt) this.anmelden(schritt.benutzername, schritt.passwort);
  }

  protected loeseCodeEin(feld: HTMLInputElement): void {
    const code = this.ziffernAus(feld.value);
    const schritt = this.schritt();
    this.fehler.set(/^\d{6}$/.test(code) ? '' : 'Bitte die 6 Ziffern eingeben');
    if (!schritt || this.fehler() || this.laeuft) return;
    this.laeuft = true;
    this.auth
      .codeEinloesen(schritt.vorgang, code)
      .pipe(finalize(() => (this.laeuft = false)))
      .subscribe((ergebnis) => {
        if (ergebnis === 'angemeldet') this.fertig();
        else this.fehler.set('Der Code stimmt nicht oder ist abgelaufen');
      });
  }

  protected zurueck(): void {
    this.schritt.set(null);
    this.fehler.set('');
  }

  private fertig(): void {
    this.schritt.set(null);
    if (this.auth.sitzung()?.id === this.vorher) this.ref.close(true);
    // Jemand anderer: Das Fenster bleibt offen, bis nichts mehr von vorher da ist.
    else this.neuLaden('/');
  }

  protected abmelden(): void {
    this.auth.logout().subscribe({
      // Hat der Server die Sitzung nicht beendet, darf es nicht so aussehen, als wäre man abgemeldet.
      complete: () => {
        if (!this.auth.sitzung()) this.neuLaden('/login');
      },
    });
  }
}
