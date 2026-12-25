import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormControl, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { Observable, Subject, startWith, switchMap } from 'rxjs';
import { baum, mitUnterordnern } from '../../core/dateien';
import { Ordner } from '../../core/models';
import { DateienService } from '../../core/services';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { fehler, pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';

const ohneStriche: ValidatorFn = ({ value }) =>
  /[/\\\p{Cc}]/u.test(value) ? fehler('Ohne / und \\ bitte') : null;

export interface NameDialogDaten {
  titel: string;
  /** Bei Dateien ohne Endung, die bleibt gleich. */
  name: string;
  hoechstens: number;
  speichere: (name: string) => Observable<unknown>;
}

/** Neuer Ordner oder Umbenennen. Schließt mit true, wenn gespeichert wurde. */
@Component({
  selector: 'app-name-dialog',
  imports: [DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen [titel]="daten.titel" (speichern)="speichern()">
      <app-textfeld label="Name" [control]="name" [hoechstens]="daten.hoechstens" />
    </app-dialog-rahmen>
  `,
})
export class NameDialog {
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly daten = inject<NameDialogDaten>(DIALOG_DATA);
  protected readonly name = new FormControl(this.daten.name, {
    nonNullable: true,
    validators: [pflicht, ohneStriche],
  });
  private readonly einmal = speicherer();

  protected speichern(): void {
    this.name.markAsTouched();
    if (this.name.invalid) return;
    this.einmal(
      () => this.daten.speichere(this.name.value.trim()),
      () => this.ref.close(true),
    );
  }
}

export interface VerschiebenDaten {
  ordner: Ordner[];
  /** Wo es jetzt liegt. */
  liegtIn: string;
  /** Beim Verschieben eines Ordners seine id: Er und seine Unterordner sind nicht wählbar. */
  ordnerId?: string;
  speichere: (zielId: string) => Observable<unknown>;
}

@Component({
  selector: 'app-verschieben-dialog',
  imports: [DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen titel="Verschieben" knopf="Verschieben" (speichern)="speichern()">
      <fieldset>
        <legend class="nur-vorlesen">{{ 'Ordner' | t }}</legend>
        @for (z of ziele; track z.id) {
          <label [style.padding-left.px]="z.tiefe * 20">
            <input
              type="radio"
              name="ziel"
              [attr.data-fokus]="z.id === ziel() ? '' : null"
              [checked]="z.id === ziel()"
              [disabled]="gesperrt.has(z.id)"
              (change)="ziel.set(z.id)"
            />
            <span>{{ z.name ?? ('Ganz oben' | t) }}</span>
          </label>
        }
      </fieldset>
    </app-dialog-rahmen>
  `,
  styles: `
    label {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      overflow-wrap: anywhere;
      cursor: pointer;
    }
    input {
      flex: none;
      width: 20px;
      height: 20px;
      margin: 0;
      accent-color: var(--accent);
    }
    label:has(:disabled) {
      color: var(--text-3);
      cursor: default;
    }
  `,
})
export class VerschiebenDialog {
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly daten = inject<VerschiebenDaten>(DIALOG_DATA);
  protected readonly ziele: { id: string; name: string | null; tiefe: number }[] = [
    { id: '', name: null, tiefe: 0 },
    ...baum(this.daten.ordner).map(({ ordner, tiefe }) => ({ ...ordner, tiefe })),
  ];
  protected readonly gesperrt = this.daten.ordnerId
    ? mitUnterordnern(this.daten.ordner, this.daten.ordnerId)
    : new Set<string>();
  protected readonly ziel = signal(this.daten.liegtIn);
  private readonly einmal = speicherer();

  protected speichern(): void {
    if (this.ziel() === this.daten.liegtIn) {
      this.ref.close();
      return;
    }
    this.einmal(
      () => this.daten.speichere(this.ziel()),
      () => this.ref.close(true),
    );
  }
}

/** Die gelöschten Dateien, alle dürfen sie wiederherstellen. */
@Component({
  selector: 'app-papierkorb-dialog',
  imports: [DialogRahmen, TPipe, SatzPipe],
  template: `
    <app-dialog-rahmen titel="Papierkorb" knopf="">
      @if (liste(); as dateien) {
        <ul>
          @for (d of dateien; track d.id) {
            <li>
              <div>
                <strong>{{ d.name }}</strong>
                <p class="klein">{{ d.lagIn || ('Ganz oben' | t) }}</p>
                <p class="klein">
                  {{ 'geloeschtVonAm' | satz: { name: d.geloeschtVon, datum: d.geloeschtAm } }}
                </p>
              </div>
              <button
                type="button"
                class="knopf"
                [attr.aria-label]="('Wiederherstellen' | t) + ': ' + d.name"
                (click)="wiederherstellen(d.id)"
              >
                {{ 'Wiederherstellen' | t }}
              </button>
            </li>
          } @empty {
            <li>{{ 'Der Papierkorb ist leer' | t }}</li>
          }
        </ul>
      }
    </app-dialog-rahmen>
  `,
  styles: `
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 12px;
      padding: 12px 0;
      overflow-wrap: anywhere;
    }
    li + li {
      border-top: 1px solid var(--line);
    }
    li > div {
      flex: 1 1 200px;
      min-width: 0;
    }
  `,
})
export class PapierkorbDialog {
  private readonly dateien = inject(DateienService);
  private readonly meldung = inject(MeldungService);
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly neu = new Subject<void>();
  protected readonly liste = toSignal(
    this.neu.pipe(
      startWith(undefined),
      switchMap(() => this.dateien.papierkorb()),
    ),
  );
  private readonly einmal = new Set<string>();

  protected wiederherstellen(id: string): void {
    if (this.einmal.has(id)) return;
    this.einmal.add(id);
    this.dateien.wiederherstellen(id).subscribe({
      next: () => this.meldung.zeige('Gespeichert'),
      // Auch nach einem Fehler: Man darf es noch einmal versuchen und sieht, was noch da ist.
      complete: () => {
        this.einmal.delete(id);
        this.neu.next();
      },
    });
  }
}
