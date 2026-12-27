import { Component, inject, input, output } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { LucideX } from '@lucide/angular';
import { TPipe } from '../i18n/pipes';
import { Text } from '../i18n/sprache.service';
import { MeldungService } from './meldung';

/** Gemeinsame Einstellungen für alle Dialoge. Das CDK hält den Fokus im Dialog und gibt ihn danach zurück. */
export const DIALOG = {
  panelClass: 'dialog-fenster',
  backdropClass: 'dialog-hintergrund',
  autoFocus: '.eingabe, [data-fokus]',
  /** Aus einem Menü geöffnet, geht der Fokus zu dessen Knopf zurück, den Eintrag gibt es dann nicht mehr. */
  get restoreFocus(): HTMLElement | boolean {
    return document.querySelector<HTMLElement>('.cdk-menu-trigger[aria-expanded="true"]') ?? true;
  },
};

/**
 * Rahmen mit Titel, Schließen-Knopf, Inhalt und Knopfleiste. Ein Knopf mit `zusatzknopf` steht dort in der Mitte.
 * Mit `knopf=""` gibt es nichts zu speichern, nur „Schließen“.
 */
@Component({
  selector: 'app-dialog-rahmen',
  imports: [TPipe, LucideX],
  template: `
    <header>
      <h2>{{ titel() | t }}</h2>
      <button
        type="button"
        class="knopf still nur-icon"
        [attr.aria-label]="'Schließen' | t"
        (click)="ref.close()"
      >
        <svg lucideX></svg>
      </button>
    </header>
    <form (submit)="$event.preventDefault(); speichern.emit()" novalidate>
      <div class="inhalt"><ng-content /></div>
      <footer>
        <button
          type="button"
          class="knopf still"
          [attr.data-fokus]="knopf() ? null : ''"
          (click)="abbrechen.emit(); ref.close()"
        >
          {{ (knopf() ? abbrechenText() : 'Schließen') | t }}
        </button>
        <ng-content select="[zusatzknopf]" />
        @if (knopf()) {
          <button
            type="submit"
            class="knopf"
            [class.primaer]="!gefahr()"
            [class.gefahr]="gefahr()"
            data-fokus
          >
            {{ knopf() | t }}
          </button>
        }
      </footer>
    </form>
    <!-- Alles außerhalb eines offenen Dialogs ist für Vorleseprogramme versteckt, auch die Meldung. -->
    <p class="nur-vorlesen" role="status">
      @if (meldung(); as m) {
        {{ m.text | t }}
      }
    </p>
  `,
  styles: `
    :host,
    form {
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    :host {
      max-height: calc(100dvh - 32px);
      border-radius: var(--radius-karte);
      background: var(--card);
      box-shadow: var(--schatten-hoch);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 16px 8px 24px;
    }
    .inhalt {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
      padding: 8px 24px 20px;
      overflow-y: auto;
    }
    footer {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 8px;
      padding: 16px 24px 20px;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 767px) {
      header {
        padding-left: 16px;
      }
      .inhalt,
      footer {
        padding-inline: 16px;
      }
      /* Drei Knöpfe passen nicht nebeneinander. */
      footer:has(> :nth-child(3)) {
        flex-direction: column;
      }
    }
  `,
})
export class DialogRahmen {
  protected readonly ref = inject(DialogRef);
  protected readonly meldung = inject(MeldungService).meldung;
  readonly titel = input.required<string>();
  readonly knopf = input('Speichern');
  readonly gefahr = input(false);
  /** Wo „Abbrechen“ missverständlich wäre, z. B. beim Absagen eines Termins. */
  readonly abbrechenText = input('Abbrechen');
  readonly speichern = output();
  /** Nur der Knopf unten, nicht das X, Esc oder ein Klick daneben. */
  readonly abbrechen = output();
}

export interface Rueckfrage {
  titel: string;
  text?: Text;
  knopf: string;
  /** Statt „Abbrechen“. */
  abbrechen?: string;
}

/** Rückfrage vor dem Löschen. Schließt mit true, wenn bestätigt wurde. */
@Component({
  selector: 'app-rueckfrage-dialog',
  imports: [DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen
      [titel]="frage.titel"
      [knopf]="frage.knopf"
      [gefahr]="true"
      [abbrechenText]="frage.abbrechen ?? 'Abbrechen'"
      (speichern)="ref.close(true)"
    >
      @if (frage.text; as text) {
        <p>{{ text | t }}</p>
      }
    </app-dialog-rahmen>
  `,
})
export class RueckfrageDialog {
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly frage = inject<Rueckfrage>(DIALOG_DATA);
}
