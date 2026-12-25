import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { DEMO_LOGIN, IST_DEMO } from '../../core/demo';
import { AuthService } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { pflicht } from '../../shared/pruefungen';
import { Sprachumschalter } from '../../shared/sprachumschalter';
import { Textfeld } from '../../shared/textfeld';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, Textfeld, Sprachumschalter, TPipe],
  template: `
    <main>
      <form class="karte" [formGroup]="form" (ngSubmit)="anmelden()">
        <img src="logo-perspektive.png" width="1024" height="191" alt="Perspektive" />
        <div class="kopf">
          <h1>{{ 'Willkommen' | t }}</h1>
          <app-sprachumschalter />
        </div>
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
        <button type="submit" class="knopf primaer">{{ 'Anmelden' | t }}</button>
        @if (istDemo) {
          <p class="klein">{{ 'Prototyp · Demo-Zugang ist schon eingetragen' | t }}</p>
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

  protected readonly istDemo = IST_DEMO;

  /** Nur in der Demo vorausgefüllt. */
  protected readonly form = inject(NonNullableFormBuilder).group({
    benutzername: [DEMO_LOGIN.benutzername, pflicht],
    passwort: [DEMO_LOGIN.passwort, pflicht],
  });
  protected readonly falsch = signal(false);
  /** Sonst wäre ein Doppelklick am Server ein zweiter Fehlversuch. */
  private laeuft = false;

  protected anmelden(): void {
    this.falsch.set(false);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.laeuft) return;
    this.laeuft = true;
    const { benutzername, passwort } = this.form.getRawValue();
    this.auth
      .login(benutzername, passwort)
      .pipe(finalize(() => (this.laeuft = false)))
      .subscribe((ok) => {
        if (ok) this.router.navigateByUrl('/');
        else this.falsch.set(true);
      });
  }
}
