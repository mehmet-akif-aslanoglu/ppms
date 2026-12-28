import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormControl } from '@angular/forms';
import {
  Observable,
  Subject,
  catchError,
  defaultIfEmpty,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { Unterhaltung } from '../../core/models';
import { MAX_GRUPPENNAME } from '../../core/nachrichten';
import { AuthService, MemberService } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { Avatar } from '../../shared/avatar';
import { DialogRahmen } from '../../shared/dialoge';
import { Ladefehler } from '../../shared/ladefehler';
import { fehler, pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';

export interface UnterhaltungDaten {
  /** Fehlt bei einer neuen Unterhaltung. */
  gruppe?: Unterhaltung;
  /** `personen` sind die ids der anderen, `name` ist leer bei Direktnachrichten. */
  speichern: (personen: string[], name: string) => Observable<Unterhaltung>;
}

export const dialogTitel = (gruppe?: Unterhaltung): string =>
  !gruppe ? 'Neue Unterhaltung' : gruppe.darfAendern ? 'Gruppe ändern' : 'Personen hinzufügen';

/**
 * Personen auswählen. Ab zwei wird es eine Gruppe, die einen Namen braucht. Auch zum Ändern.
 * Wer die Gruppe nicht ändern darf, kann nur Personen hinzufügen.
 */
@Component({
  selector: 'app-neue-unterhaltung-dialog',
  imports: [DialogRahmen, Textfeld, Avatar, Ladefehler, TPipe],
  template: `
    <app-dialog-rahmen
      [titel]="titel"
      [knopf]="alleDabei() ? '' : daten.gruppe ? 'Speichern' : 'Beginnen'"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <fieldset class="feld" aria-describedby="fehler-personen">
        <legend>{{ (daten.gruppe ? 'Personen' : 'Mit wem?') | t }}</legend>
        @if (team() === null) {
          <app-ladefehler (nochmal)="nochmal.next()" />
        }
        <div class="personen">
          @for (person of team(); track person.id) {
            <label>
              <input
                type="checkbox"
                [checked]="gewaehlt().includes(person.id)"
                [disabled]="fest.includes(person.id)"
                (change)="wechsle(person.id)"
              />
              <app-avatar [name]="person.name" />
              <span>{{ person.name }}</span>
            </label>
          }
        </div>
        @if (alleDabei()) {
          <p class="klein">{{ 'Es sind schon alle dabei.' | t }}</p>
        }
        <p id="fehler-personen" class="feld-fehler" role="alert">
          {{ niemand() ? ('Bitte mindestens eine Person auswählen' | t) : '' }}
        </p>
      </fieldset>
      @if (daten.gruppe ? daten.gruppe.darfAendern : gewaehlt().length > 1) {
        <app-textfeld label="Name der Gruppe" [control]="name" />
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
    label:has(:disabled) {
      cursor: default;
    }
    label:has(:checked) {
      background: var(--accent-soft);
    }
    input {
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
export class NeueUnterhaltungDialog {
  private readonly ref = inject<DialogRef<Unterhaltung>>(DialogRef);
  protected readonly daten = inject<UnterhaltungDaten>(DIALOG_DATA);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly members = inject(MemberService);
  private readonly ich = inject(AuthService).sitzung()?.id;
  protected readonly einmal = speicherer();

  protected readonly nochmal = new Subject<void>();
  /** Alle anderen. undefined, solange geladen wird, null, wenn das nicht geht. */
  protected readonly team = toSignal(
    this.nochmal.pipe(
      startWith(undefined),
      switchMap(() =>
        this.members.berater().pipe(
          map((alle) => alle.filter((p) => p.id !== this.ich)),
          defaultIfEmpty(null),
          catchError(() => of(null)),
        ),
      ),
    ),
  );
  /** Die ids der anderen, die schon dabei sind. */
  private readonly dabei =
    this.daten.gruppe?.personen.map((p) => p.id).filter((id) => id !== this.ich) ?? [];
  protected readonly titel = dialogTitel(this.daten.gruppe);
  /** Entfernen darf nur, wer die Gruppe ändern darf. */
  protected readonly fest = this.daten.gruppe?.darfAendern === false ? this.dabei : [];
  /** Die ids. */
  protected readonly gewaehlt = signal<string[]>(this.dabei);
  /** Dann gibt es niemanden zum Hinzufügen. */
  protected readonly alleDabei = computed(
    () => !!this.fest.length && !!this.team()?.every((p) => this.fest.includes(p.id)),
  );
  /** Ohne Auswahl auf den Knopf gedrückt. */
  protected readonly niemand = signal(false);
  protected readonly name = new FormControl(this.daten.gruppe?.name ?? '', {
    nonNullable: true,
    validators: [
      pflicht,
      ({ value }) =>
        value.trim().length > MAX_GRUPPENNAME
          ? fehler({ satz: 'hoechstensZeichen', werte: { n: MAX_GRUPPENNAME } })
          : null,
    ],
  });

  protected wechsle(id: string): void {
    this.niemand.set(false);
    this.gewaehlt.update((alle) =>
      alle.includes(id) ? alle.filter((p) => p !== id) : [...alle, id],
    );
  }

  /** Auf kleinen Schirmen liegt der Fehler sonst unter dem Rand. */
  private zeigeName(): void {
    const feld = this.host.querySelector('app-textfeld');
    feld?.querySelector('input')?.focus();
    afterNextRender(() => feld?.scrollIntoView({ block: 'end' }), { injector: this.injector });
  }

  protected speichern(): void {
    if (!this.team()) return;
    const personen = this.gewaehlt();
    const gruppe = !!this.daten.gruppe || personen.length > 1;
    // Wer nur hinzufügen darf, muss dafür jemanden neu ausgewählt haben.
    this.niemand.set(personen.length === this.fest.length);
    if (gruppe) this.name.markAsTouched();
    if (this.niemand()) return;
    if (gruppe && this.name.invalid) return this.zeigeName();
    this.einmal(
      () => this.daten.speichern(personen, gruppe ? this.name.value.trim() : ''),
      (unterhaltung) => this.ref.close(unterhaltung),
    );
  }
}
