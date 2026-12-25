import { Component, computed, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { _IdGenerator } from '@angular/cdk/a11y';
import { HAEUFIGE_LAENDER, LAENDER } from '../core/laender';
import { TPipe } from '../i18n/pipes';
import { Sprache } from '../i18n/saetze';
import { SpracheService } from '../i18n/sprache.service';

/** Wie ein gespeichertes Land angezeigt wird. Was nicht in der Liste ist, bleibt, wie es ist. */
export function landName(wert: string, sprache: Sprache): string {
  const code = Object.keys(LAENDER).find((c) => LAENDER[c] === wert);
  if (sprache !== 'tr' || !code) return wert;
  return new Intl.DisplayNames('tr', { type: 'region' }).of(code) ?? wert;
}

/** Beschriftung und Auswahl eines Landes. Tippt man die ersten Buchstaben, springt sie dorthin. */
@Component({
  selector: 'app-laenderwahl',
  imports: [ReactiveFormsModule, TPipe],
  host: { class: 'feld' },
  template: `
    <label [for]="id">{{ label() | t }}</label>
    <select class="eingabe" [id]="id" [formControl]="control()">
      @for (wert of zusatz(); track wert) {
        <option [value]="wert">{{ wert || 'Keine Angabe' | t }}</option>
      }
      <!-- Ein altes Land, das nicht in der Liste ist, bleibt so erhalten. -->
      @if (fremd; as wert) {
        <option [value]="wert">{{ wert }}</option>
      }
      <optgroup [label]="'Häufig' | t">
        @for (land of laender().haeufig; track land.wert) {
          <option [value]="land.wert">{{ land.name }}</option>
        }
      </optgroup>
      <optgroup [label]="'Alle Länder' | t">
        @for (land of laender().alle; track land.wert) {
          <option [value]="land.wert">{{ land.name }}</option>
        }
      </optgroup>
    </select>
  `,
})
export class Laenderwahl {
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  /** Was es außer den Ländern gibt, `''` heißt „Keine Angabe“. */
  readonly zusatz = input<string[]>([]);

  /** Welche Länder ganz oben stehen, die anderen folgen darunter. */
  readonly haeufige = input(HAEUFIGE_LAENDER);

  private readonly sprache = inject(SpracheService);
  protected readonly id = inject(_IdGenerator).getId('land-');

  protected get fremd(): string {
    const wert = this.control().value;
    return this.zusatz().includes(wert) || Object.values(LAENDER).includes(wert) ? '' : wert;
  }

  protected readonly laender = computed(() => {
    const sprache = this.sprache.sprache();
    const land = (code: string) => ({
      wert: LAENDER[code],
      name: landName(LAENDER[code], sprache),
    });
    return {
      haeufig: this.haeufige().map(land),
      alle: Object.keys(LAENDER)
        .filter((code) => !this.haeufige().includes(code))
        .map(land)
        .sort((a, b) => a.name.localeCompare(b.name, sprache)),
    };
  });
}
