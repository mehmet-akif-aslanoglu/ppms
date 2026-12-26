import {
  Component,
  computed,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormControl } from '@angular/forms';
import { BehaviorSubject, catchError, defaultIfEmpty, finalize, map, of, switchMap } from 'rxjs';
import { Berater, Unterhaltung } from '../../core/models';
import { MAX_GRUPPENNAME } from '../../core/nachrichten';
import { AuthService, MemberService, NachrichtenService } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { Avatar } from '../../shared/avatar';
import { DialogRahmen } from '../../shared/dialoge';
import { Ladefehler } from '../../shared/ladefehler';
import { MeldungService } from '../../shared/meldung';
import { fehler, pflicht } from '../../shared/pruefungen';
import { Textfeld } from '../../shared/textfeld';

/**
 * Personen auswählen. Ab zwei wird es eine Gruppe, die einen Namen braucht. Mit `DIALOG_DATA` wird
 * diese Gruppe bearbeitet. Der Dialog speichert selbst und schließt mit der Unterhaltung.
 */
@Component({
  selector: 'app-unterhaltung-dialog',
  imports: [DialogRahmen, Textfeld, Avatar, Ladefehler, TPipe],
  template: `
    <app-dialog-rahmen
      [titel]="gruppe ? 'Gruppe bearbeiten' : 'Neue Unterhaltung'"
      [knopf]="gruppe ? 'Speichern' : 'Beginnen'"
      (speichern)="speichern()"
    >
      @if (team(); as alle) {
        <fieldset class="feld" aria-describedby="fehler-personen">
          <legend>{{ 'Mit wem?' | t }}</legend>
          <div class="personen">
            @for (person of alle; track person.id) {
              <label>
                <input
                  type="checkbox"
                  [checked]="gewaehlt().includes(person.id)"
                  [disabled]="person.id === bleibt"
                  (change)="wechsle(person.id)"
                />
                <app-avatar [name]="person.name" />
                <span>{{ person.name }}</span>
              </label>
            }
          </div>
          <p id="fehler-personen" class="feld-fehler" role="alert">
            {{ niemand() ? ('Bitte mindestens eine Person auswählen' | t) : '' }}
          </p>
        </fieldset>
        @if (darfFreigeben()) {
          <label class="freigeben">
            <input
              type="checkbox"
              aria-describedby="freigeben-gilt"
              [checked]="freigeben()"
              (change)="freigeben.set(!freigeben())"
            />
            <span>
              {{ 'Bisherige Nachrichten freigeben' | t }}
              <span id="freigeben-gilt" class="klein">{{
                'Gilt für alle, die du jetzt hinzufügst.' | t
              }}</span>
            </span>
          </label>
        }
        @if (gruppe || gewaehlt().length > 1) {
          <app-textfeld label="Name der Gruppe" [control]="name" />
        }
      } @else if (team() === null) {
        <app-ladefehler (nochmal)="versuch.next()" />
      }
    </app-dialog-rahmen>
  `,
  styles: `
    .personen {
      display: grid;
    }
    label {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 4px 12px;
      border-radius: var(--radius-feld);
      cursor: pointer;
    }
    label:has(:checked) {
      background: var(--accent-soft);
    }
    .freigeben .klein {
      display: block;
    }
    label:has(:disabled) {
      cursor: default;
    }
    input {
      flex: none;
      width: 24px;
      height: 24px;
      margin: 0;
      accent-color: var(--accent);
    }
    @media (hover: hover) {
      label:not(:has(:checked)):hover {
        background: var(--raised);
      }
    }
  `,
})
export class UnterhaltungDialog {
  private readonly ref = inject<DialogRef<Unterhaltung>>(DialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly nachrichten = inject(NachrichtenService);
  private readonly members = inject(MemberService);
  private readonly meldung = inject(MeldungService);
  private readonly ich = inject(AuthService).sitzung()?.id;
  protected readonly gruppe = inject<Unterhaltung | null>(DIALOG_DATA);

  /** Wer außer einem selbst in der Gruppe ist. */
  private readonly bisher = (this.gruppe?.personen ?? []).filter((p) => p.id !== this.ich);
  /** Wer die Gruppe angelegt hat, ist nicht abwählbar, solange die Person dabei ist. */
  protected readonly bleibt = this.bisher.find((p) => p.id === this.gruppe?.angelegtVonId)?.id;
  protected readonly gewaehlt = signal(this.bisher.map((p) => p.id));
  /** Nur wer die Gruppe angelegt hat, und nur, wenn gerade jemand dazukommt. */
  protected readonly darfFreigeben = computed(
    () =>
      !!this.gruppe &&
      this.gruppe.angelegtVonId === this.ich &&
      this.gewaehlt().some((id) => !this.bisher.some((p) => p.id === id)),
  );
  protected readonly freigeben = signal(false);
  /** Ohne Auswahl auf „Beginnen“ gedrückt. */
  protected readonly niemand = signal(false);
  protected readonly name = new FormControl(this.gruppe?.name ?? '', {
    nonNullable: true,
    validators: [
      pflicht,
      ({ value }) =>
        value.trim().length > MAX_GRUPPENNAME
          ? fehler({ satz: 'hoechstensZeichen', werte: { n: MAX_GRUPPENNAME } })
          : null,
    ],
  });
  private laeuft = false;

  protected readonly versuch = new BehaviorSubject<void>(undefined);
  /** undefined, solange geladen wird, null bei einem Ausfall. */
  protected readonly team = toSignal(
    this.versuch.pipe(
      switchMap(() =>
        this.members.berater(true).pipe(
          map((alle) => this.auswahl(alle)),
          defaultIfEmpty(null),
          catchError(() => of(null)),
        ),
      ),
    ),
  );

  constructor() {
    // Die Kästchen gibt es erst, wenn das Team geladen ist.
    effect(() => {
      if (!this.team()) return;
      afterNextRender(
        () => {
          if (document.activeElement instanceof HTMLInputElement) return;
          this.host.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus();
        },
        { injector: this.injector },
      );
    });
  }

  protected wechsle(person: string): void {
    this.niemand.set(false);
    this.gewaehlt.update((alle) =>
      alle.includes(person) ? alle.filter((p) => p !== person) : [...alle, person],
    );
    if (!this.darfFreigeben()) this.freigeben.set(false);
  }

  protected speichern(): void {
    if (!this.team() || this.laeuft) return;
    const personenIds = this.gewaehlt();
    const alsGruppe = !!this.gruppe || personenIds.length > 1;
    // Leer darf eine Gruppe nur bleiben, wenn schon sonst niemand mehr dabei ist.
    const fehlt = !personenIds.length && (!this.gruppe || this.bisher.length > 0);
    this.niemand.set(fehlt);
    if (alsGruppe) this.name.markAsTouched();
    if (fehlt) return;
    if (alsGruppe && this.name.invalid) return this.zeigeName();

    const name = alsGruppe ? this.name.value.trim() : '';
    const speichere = this.gruppe
      ? this.nachrichten.gruppeAendern(
          this.gruppe.id,
          { name: this.gruppe.name, personenIds: this.bisher.map((p) => p.id) },
          { name, personenIds },
          this.freigeben(),
        )
      : this.nachrichten.beginnen(personenIds, name);
    this.laeuft = true;
    speichere.pipe(finalize(() => (this.laeuft = false))).subscribe({
      next: (unterhaltung) => this.ref.close(unterhaltung),
      // Mit Backend zeigt schon die Anfrage eine Meldung.
      error: () =>
        this.meldung.zeige('Speichern fehlgeschlagen. Bitte noch einmal versuchen.', 'hinweis'),
    });
  }

  /** Alle außer einem selbst. Wer schon in der Gruppe ist, steht auch da. */
  private auswahl(team: Berater[]): Berater[] {
    const fehlende = this.bisher.filter((p) => !team.some((t) => t.id === p.id));
    return [...team.filter((p) => p.id !== this.ich), ...fehlende];
  }

  /** Auf kleinen Schirmen liegt der Fehler sonst unter dem Rand. */
  private zeigeName(): void {
    const feld = this.host.querySelector('app-textfeld');
    feld?.querySelector('input')?.focus();
    afterNextRender(() => feld?.scrollIntoView({ block: 'end' }), { injector: this.injector });
  }
}
