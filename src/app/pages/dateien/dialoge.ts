import {
  Component,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormControl, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import {
  Observable,
  Subject,
  catchError,
  defaultIfEmpty,
  of,
  scan,
  startWith,
  switchMap,
} from 'rxjs';
import { baum, mitUnterordnern } from '../../core/dateien';
import { GeloeschteDatei, Ordner } from '../../core/models';
import { DateienService } from '../../core/services';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
import { MeldungService } from '../../shared/meldung';
import { fehler, pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';
import { zeilenFokus } from '../aufgaben/zeilen-fokus';

const ohneStriche: ValidatorFn = ({ value }) =>
  /[/\\\p{Cc}]/u.test(value) ? fehler('Ohne / und \\ bitte') : null;

export interface NameDialogDaten {
  titel: string;
  label: string;
  /** Bei Dateien ohne Endung, die bleibt gleich. */
  name: string;
  hoechstens: number;
  /** Ob es den Namen im selben Ordner schon gibt. */
  vergeben: (name: string) => boolean;
  speichere: (name: string) => Observable<unknown>;
}

/** Neuer Ordner oder Umbenennen. Schließt mit true, wenn gespeichert wurde. */
@Component({
  selector: 'app-name-dialog',
  imports: [DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen
      [titel]="daten.titel"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <app-textfeld [label]="daten.label" [control]="name" [hoechstens]="daten.hoechstens" />
    </app-dialog-rahmen>
  `,
})
export class NameDialog {
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly daten = inject<NameDialogDaten>(DIALOG_DATA);
  protected readonly name = new FormControl(this.daten.name, {
    nonNullable: true,
    validators: [
      pflicht,
      ohneStriche,
      ({ value }) =>
        this.daten.vergeben(value.trim()) ? fehler('Diesen Namen gibt es hier schon') : null,
    ],
  });
  protected readonly einmal = speicherer();

  constructor() {
    // Der alte Name ist markiert, so lässt er sich gleich ersetzen.
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => host.querySelector('input')?.select());
  }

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
  /** Was verschoben wird. */
  name: string;
  ordner: Ordner[];
  /** Wo es jetzt liegt. */
  liegtIn: string;
  /** Beim Verschieben eines Ordners seine id: Er und seine Unterordner sind nicht wählbar. */
  ordnerId?: string;
  speichere: (zielId: string) => Observable<unknown>;
}

/** Schließt mit der id des neuen Ordners, wenn verschoben wurde. */
@Component({
  selector: 'app-verschieben-dialog',
  imports: [DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen
      titel="Verschieben"
      knopf="Verschieben"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <strong class="name">{{ daten.name }}</strong>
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
            <span>{{ z.name ?? ('Dateien' | t) }}</span>
          </label>
        }
      </fieldset>
    </app-dialog-rahmen>
  `,
  styles: `
    .name {
      overflow-wrap: anywhere;
    }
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
  private readonly ref = inject<DialogRef<string>>(DialogRef);
  protected readonly daten = inject<VerschiebenDaten>(DIALOG_DATA);
  protected readonly ziele: { id: string; name: string | null; tiefe: number }[] = [
    { id: '', name: null, tiefe: 0 },
    ...baum(this.daten.ordner).map(({ ordner, tiefe }) => ({ ...ordner, tiefe })),
  ];
  protected readonly gesperrt = this.daten.ordnerId
    ? mitUnterordnern(this.daten.ordner, this.daten.ordnerId)
    : new Set<string>();
  protected readonly ziel = signal(this.daten.liegtIn);
  protected readonly einmal = speicherer();

  constructor() {
    // Dort liegt es schon. Der Knopf gehört zum Rahmen, der ihn nur beim Speichern sperrt.
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      const knopf = host.querySelector('button[type=submit]');
      if (this.ziel() === this.daten.liegtIn) knopf?.setAttribute('aria-disabled', 'true');
      else knopf?.removeAttribute('aria-disabled');
    });
  }

  protected speichern(): void {
    const ziel = this.ziel();
    if (ziel === this.daten.liegtIn) return;
    this.einmal(
      () => this.daten.speichere(ziel),
      () => this.ref.close(ziel),
    );
  }
}

/** Die gelöschten Dateien, alle dürfen sie wiederherstellen. */
@Component({
  selector: 'app-papierkorb-dialog',
  imports: [DialogRahmen, Ladefehler, Laedt, TPipe, SatzPipe],
  template: `
    <app-dialog-rahmen titel="Papierkorb" knopf="">
      @if (liste(); as dateien) {
        <ul tabindex="-1" [attr.aria-label]="'Papierkorb' | t">
          @for (d of dateien; track d.id) {
            <li>
              <div>
                <strong>{{ d.name }}</strong>
                <p class="klein">{{ d.lagIn || ('Dateien' | t) }}</p>
                <p class="klein">
                  {{ 'geloeschtVonAm' | satz: { name: d.geloeschtVon, datum: d.geloeschtAm } }}
                </p>
              </div>
              <button
                type="button"
                class="knopf"
                [attr.aria-label]="('Wiederherstellen' | t) + ': ' + d.name"
                (click)="wiederherstellen(d.id, $index)"
              >
                {{ 'Wiederherstellen' | t }}
              </button>
            </li>
          } @empty {
            <li>{{ 'Der Papierkorb ist leer' | t }}</li>
          }
        </ul>
      } @else if (liste() === null) {
        <app-ladefehler (nochmal)="neu.next()" />
      } @else {
        <app-laedt />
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
  protected readonly neu = new Subject<void>();
  /** undefined, solange geladen wird, null, wenn es sich noch nie laden ließ. */
  protected readonly liste = toSignal(
    this.neu.pipe(
      startWith(undefined),
      switchMap(() =>
        this.dateien.papierkorb().pipe(
          // Ein fehlgeschlagener Aufruf endet ohne Wert.
          defaultIfEmpty(null),
          catchError(() => of(null)),
        ),
      ),
      // Bei einem Ausfall bleibt stehen, was schon da war.
      scan((bisher: GeloeschteDatei[] | null, neu) => neu ?? bisher, null),
    ),
  );
  private readonly merkeZeile = zeilenFokus(
    computed(() => this.liste()?.map((d) => d.id) ?? []),
    'li button',
  );
  private readonly einmal = new Set<string>();

  protected wiederherstellen(id: string, stelle: number): void {
    if (this.einmal.has(id)) return;
    this.einmal.add(id);
    this.dateien.wiederherstellen(id).subscribe({
      next: () => {
        this.meldung.zeige('Wiederhergestellt');
        this.merkeZeile(id, stelle);
      },
      // Auch nach einem Fehler: Man darf es noch einmal versuchen und sieht, was noch da ist.
      complete: () => {
        this.einmal.delete(id);
        this.neu.next();
      },
    });
  }
}
