import { Component, Injectable, inject } from '@angular/core';
import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { TPipe } from '../i18n/pipes';
import { SpracheService } from '../i18n/sprache.service';
import { DarstellungService, FARBEN, SCHRIFTEN } from '../shared/darstellung.service';
import { DIALOG, DialogRahmen } from '../shared/dialoge';
import { MenueZustand } from './menue-zustand';

/** Farbe und Schrift wählen. Die Seite dahinter zeigt jede Wahl sofort. */
@Component({
  selector: 'app-darstellung-dialog',
  imports: [DialogRahmen, TPipe],
  template: `
    <!-- Ohne „Speichern“ gilt wieder die bisherige Wahl, es geht nichts Getipptes verloren. -->
    <app-dialog-rahmen
      titel="Darstellung"
      [fragtVorVerwerfen]="false"
      (speichern)="ref.close(true)"
    >
      <fieldset class="feld">
        <legend>{{ 'Farbe' | t }}</legend>
        <div class="auswahl farben">
          @for (f of farben; track f.wert) {
            <label>
              <input
                type="radio"
                name="farbe"
                [checked]="darstellung.farbe() === f.wert"
                (change)="darstellung.farbe.set(f.wert)"
              />
              <span>
                <span class="muster" [attr.data-farbe]="f.wert" aria-hidden="true">
                  <i class="menue"></i><i class="knopfprobe"></i><i class="hell"></i>
                </span>
                {{ f.name | t }}
              </span>
            </label>
          }
        </div>
      </fieldset>
      <fieldset class="feld">
        <legend>{{ 'Schrift' | t }}</legend>
        <div class="auswahl schriften">
          @for (s of schriften; track s.wert) {
            <label>
              <input
                type="radio"
                name="schrift"
                [checked]="darstellung.schrift() === s.wert"
                (change)="darstellung.schrift.set(s.wert)"
              />
              <span class="probe" [attr.data-schrift]="s.wert">{{ s.name }}</span>
            </label>
          }
        </div>
      </fieldset>
      <p class="klein">{{ 'Gilt nur für dieses Gerät. PDFs sehen immer gleich aus.' | t }}</p>
    </app-dialog-rahmen>
  `,
  styles: `
    .auswahl {
      display: grid;
      gap: 8px;
    }
    .farben {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .schriften {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    label {
      position: relative;
    }
    input {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }
    input + span {
      display: grid;
      place-items: center;
      gap: 8px;
      min-height: 48px;
      padding: 8px;
      border: 1px solid var(--field-line);
      border-radius: var(--radius-feld);
      text-align: center;
    }
    input:checked + span {
      border-color: var(--accent);
      background: var(--accent-soft);
      box-shadow: inset 0 0 0 1px var(--accent);
      font-weight: 600;
    }
    input:focus-visible + span {
      outline: 3px solid var(--fokus);
      outline-offset: 2px;
    }
    /* Eine kleine Seite in den Farben der Variante */
    .muster {
      display: grid;
      grid-template: 1fr 1fr / 1fr 2fr;
      width: 100%;
      height: 48px;
      overflow: hidden;
      border: 1px solid var(--line);
      border-radius: var(--radius-innen);
      background: var(--page);
    }
    .menue {
      grid-row: 1 / -1;
      background: var(--menue-grund);
    }
    .knopfprobe,
    .hell {
      margin: 6px;
      border-radius: 4px;
      background: var(--accent);
    }
    .hell {
      margin-top: 0;
      background: var(--accent-bright);
    }
    .probe {
      font-family: var(--schrift), system-ui, sans-serif;
    }
  `,
})
export class DarstellungDialog {
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly darstellung = inject(DarstellungService);
  protected readonly farben = FARBEN;
  protected readonly schriften = SCHRIFTEN;
}

/** Öffnet die Auswahl. Ohne „Speichern“ gilt danach wieder, was vorher eingestellt war. */
@Injectable({ providedIn: 'root' })
export class DarstellungAuswahl {
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly darstellung = inject(DarstellungService);
  private readonly menue = inject(MenueZustand);

  oeffne(): void {
    const farbe = this.darstellung.farbe();
    const schrift = this.darstellung.schrift();
    const menueKnopf = this.menue.schliesse(false);
    this.dialog
      .open<boolean>(DarstellungDialog, {
        ...DIALOG,
        restoreFocus: menueKnopf ?? DIALOG.restoreFocus,
        autoFocus: 'input:checked',
        ariaLabel: this.sprache.t('Darstellung'),
      })
      .closed.subscribe((gespeichert) => {
        if (gespeichert) return;
        this.darstellung.farbe.set(farbe);
        this.darstellung.schrift.set(schrift);
      });
  }
}
