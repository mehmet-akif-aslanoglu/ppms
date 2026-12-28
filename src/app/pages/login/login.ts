import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { Anmeldeziel } from '../../core/anmeldeziel';
import { DEMO_LOGIN, IST_DEMO } from '../../core/demo';
import { AuthService, CodeNoetig } from '../../core/services';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { MeldungService } from '../../shared/meldung';
import { codeGueltig, ohneLeerzeichen, pflicht, fehler } from '../../shared/pruefungen';
import { Sprachumschalter } from '../../shared/sprachumschalter';
import { Textfeld } from '../../shared/textfeld';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, Textfeld, Sprachumschalter, TPipe, SatzPipe],
  template: `
    <main>
      <form class="karte" [formGroup]="form" (ngSubmit)="schritt() ? loeseCodeEin() : anmelden()">
        <img src="logo-perspektive.png" width="1024" height="191" alt="Perspektive" />
        <div class="kopf">
          <h1>{{ 'Willkommen' | t }}</h1>
          <app-sprachumschalter />
        </div>
        @if (schritt(); as s) {
          <p class="an" role="status">{{ 'codeGeschickt' | satz: { an: s.an } }}</p>
          <app-textfeld
            label="Code"
            autocomplete="one-time-code"
            [ziffern]="true"
            [control]="code"
          />
          <button type="submit" class="knopf primaer" [attr.aria-disabled]="laeuft() ? true : null">
            {{ (laeuft() === 'anmelden' ? 'Wird angemeldet …' : 'Anmelden') | t }}
          </button>
          <button
            type="button"
            class="knopf"
            [attr.aria-disabled]="laeuft() ? true : null"
            (click)="neuerCode()"
          >
            {{ (laeuft() === 'code' ? 'Wird geschickt …' : 'Neuen Code schicken') | t }}
          </button>
          <button type="button" class="knopf still" (click)="zurueck()">{{ 'Zurück' | t }}</button>
        } @else {
          <app-textfeld
            label="Benutzername"
            autocomplete="username"
            [control]="form.controls.benutzername"
          />
          <app-textfeld
            label="Passwort"
            art="passwort"
            autocomplete="current-password"
            [control]="form.controls.passwort"
          />
          @if (falsch()) {
            <p class="feld-fehler" role="alert">
              {{ 'Benutzername oder Passwort stimmt nicht' | t }}
            </p>
          }
          <button type="submit" class="knopf primaer" [attr.aria-disabled]="laeuft() ? true : null">
            {{ (laeuft() ? 'Wird angemeldet …' : 'Anmelden') | t }}
          </button>
          @if (istDemo) {
            <p class="klein">{{ 'Prototyp · Demo-Zugang ist schon eingetragen' | t }}</p>
          }
        }
      </form>
    </main>
  `,
  styles: `
    main {
      display: grid;
      place-items: center;
      min-height: 100dvh;
      padding: 16px;
      background: var(--accent-soft);
    }
    .karte {
      display: grid;
      gap: 16px;
      width: min(440px, 100%);
      padding: 32px;
    }
    img {
      justify-self: center;
      width: 260px;
      max-width: 100%;
      height: auto;
      margin: 4px 0 8px;
    }
    .kopf {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
    app-sprachumschalter {
      width: 124px;
    }
    p.klein {
      text-align: center;
    }
    .an {
      overflow-wrap: anywhere;
    }
    @media (max-width: 767px) {
      .karte {
        padding: 24px 20px;
      }
      /* Titel und Umschalter bleiben in beiden Sprachen in einer Zeile */
      h1 {
        font-size: 28px;
      }
      app-sprachumschalter {
        width: 108px;
      }
    }
    @media (max-width: 389px) {
      h1 {
        font-size: 26px;
      }
      /* Der deutsche Hinweis braucht hier zwei Zeilen, der türkische nur eine */
      p.klein {
        min-height: 2lh;
      }
    }
    @media (max-width: 359px) {
      h1 {
        font-size: 20px;
      }
    }
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly meldung = inject(MeldungService);
  private readonly ziel = inject(Anmeldeziel);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly istDemo = IST_DEMO;

  /** Nur in der Demo vorausgefüllt. */
  protected readonly form = inject(NonNullableFormBuilder).group({
    benutzername: [DEMO_LOGIN.benutzername, pflicht],
    passwort: [DEMO_LOGIN.passwort, pflicht],
  });
  protected readonly code = inject(NonNullableFormBuilder).control('', codeGueltig);
  protected readonly falsch = signal(false);
  /** Der zweite Schritt mit Code, sonst null. Nur im Speicher. */
  protected readonly schritt = signal<CodeNoetig | null>(null);
  /** Was gerade unterwegs ist. Sonst wäre ein Doppelklick am Server ein zweiter Fehlversuch. */
  protected readonly laeuft = signal<'anmelden' | 'code' | null>(null);

  constructor() {
    // Nur mit Maus, am Handy würde die Tastatur aufspringen.
    if (window.matchMedia('(hover: hover)').matches) this.fokussiere('username');
    ohneLeerzeichen(this.code).pipe(takeUntilDestroyed()).subscribe();
  }

  protected anmelden(): void {
    this.falsch.set(false);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.schicke();
  }

  protected neuerCode(): void {
    this.schicke(true);
  }

  protected loeseCodeEin(): void {
    this.code.markAsTouched();
    const schritt = this.schritt();
    if (!schritt || this.code.invalid || this.laeuft()) return;
    this.laeuft.set('anmelden');
    this.auth
      .codeEinloesen(schritt.vorgang, this.code.value)
      .pipe(finalize(() => this.laeuft.set(null)))
      .subscribe((ergebnis) => {
        if (ergebnis === 'angemeldet') this.fertig();
        else this.code.setErrors(fehler('Der Code stimmt nicht oder ist abgelaufen'));
      });
  }

  protected zurueck(): void {
    this.schritt.set(null);
    this.code.reset();
    this.form.controls.passwort.reset('');
  }

  /** Benutzername und Passwort schicken, auch für einen neuen Code. */
  private schicke(nochmal = false): void {
    if (this.laeuft()) return;
    this.laeuft.set(nochmal ? 'code' : 'anmelden');
    const { benutzername, passwort } = this.form.getRawValue();
    this.auth
      .login(benutzername, passwort)
      .pipe(finalize(() => this.laeuft.set(null)))
      .subscribe((ergebnis) => {
        if (ergebnis === 'angemeldet') this.fertig();
        else if (ergebnis === 'falsch') {
          // Beim neuen Code: Das Passwort gilt nicht mehr, also zurück.
          if (this.schritt()) this.zurueck();
          this.falsch.set(true);
          this.fokussiere('current-password');
        } else {
          this.schritt.set(ergebnis);
          this.code.reset();
          if (nochmal) this.meldung.zeige('Neuer Code geschickt');
          this.fokussiere('one-time-code');
        }
      });
  }

  private fertig(): void {
    this.zurueck();
    this.router.navigateByUrl(this.ziel.nimm());
  }

  /** Markiert auch, was schon im Feld steht. So lässt es sich gleich überschreiben. */
  private fokussiere(autocomplete: string): void {
    afterNextRender(
      () => {
        const feld = this.host.querySelector<HTMLInputElement>(
          `input[autocomplete=${autocomplete}]`,
        );
        feld?.focus();
        feld?.select();
      },
      { injector: this.injector },
    );
  }
}
