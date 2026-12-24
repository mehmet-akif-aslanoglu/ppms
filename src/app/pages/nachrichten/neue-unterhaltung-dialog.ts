import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { DialogRef } from '@angular/cdk/dialog';
import { FormControl } from '@angular/forms';
import { BERATER } from '../../core/models';
import { MAX_GRUPPENNAME } from '../../core/nachrichten';
import { AuthService } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { Avatar } from '../../shared/avatar';
import { DialogRahmen } from '../../shared/dialoge';
import { fehler, pflicht } from '../../shared/pruefungen';
import { Textfeld } from '../../shared/textfeld';

export interface NeueUnterhaltung {
  personen: string[];
  /** Leer bei nur einer Person. */
  name: string;
}

/** Personen auswählen. Ab zwei wird es eine Gruppe, die einen Namen braucht. */
@Component({
  selector: 'app-neue-unterhaltung-dialog',
  imports: [DialogRahmen, Textfeld, Avatar, TPipe],
  template: `
    <app-dialog-rahmen titel="Neue Unterhaltung" knopf="Beginnen" (speichern)="beginnen()">
      <fieldset class="feld" aria-describedby="fehler-personen">
        <legend>{{ 'Mit wem?' | t }}</legend>
        <div class="personen">
          @for (person of team; track person) {
            <label>
              <input
                type="checkbox"
                [checked]="gewaehlt().includes(person)"
                (change)="wechsle(person)"
              />
              <app-avatar [name]="person" />
              <span>{{ person }}</span>
            </label>
          }
        </div>
        <p id="fehler-personen" class="feld-fehler" role="alert">
          {{ niemand() ? ('Bitte mindestens eine Person auswählen' | t) : '' }}
        </p>
      </fieldset>
      @if (gewaehlt().length > 1) {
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
  private readonly ref = inject<DialogRef<NeueUnterhaltung>>(DialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly ich = inject(AuthService).sitzung()?.name;

  protected readonly team = BERATER.filter((person) => person !== this.ich);
  protected readonly gewaehlt = signal<string[]>([]);
  /** Ohne Auswahl auf „Beginnen“ gedrückt. */
  protected readonly niemand = signal(false);
  protected readonly name = new FormControl('', {
    nonNullable: true,
    validators: [
      pflicht,
      ({ value }) =>
        value.trim().length > MAX_GRUPPENNAME
          ? fehler({ satz: 'hoechstensZeichen', werte: { n: MAX_GRUPPENNAME } })
          : null,
    ],
  });

  protected wechsle(person: string): void {
    this.niemand.set(false);
    this.gewaehlt.update((alle) =>
      alle.includes(person) ? alle.filter((p) => p !== person) : [...alle, person],
    );
  }

  /** Auf kleinen Schirmen liegt der Fehler sonst unter dem Rand. */
  private zeigeName(): void {
    const feld = this.host.querySelector('app-textfeld');
    feld?.querySelector('input')?.focus();
    afterNextRender(() => feld?.scrollIntoView({ block: 'end' }), { injector: this.injector });
  }

  protected beginnen(): void {
    const personen = this.gewaehlt();
    const gruppe = personen.length > 1;
    this.niemand.set(!personen.length);
    if (gruppe) this.name.markAsTouched();
    if (!personen.length) return;
    if (gruppe && this.name.invalid) return this.zeigeName();
    this.ref.close({ personen, name: gruppe ? this.name.value.trim() : '' });
  }
}
