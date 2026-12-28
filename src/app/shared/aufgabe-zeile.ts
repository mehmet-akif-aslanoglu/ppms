import { Component, DestroyRef, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCircleAlert, LucideUndo2 } from '@lucide/angular';
import { finalize } from 'rxjs';
import { formatDatum, jahrVon, parseDatum, sortierwert } from '../core/datum';
import { heute } from '../core/heute';
import { Aufgabe } from '../core/models';
import { SatzPipe, TPipe } from '../i18n/pipes';
import { SpracheService, Text } from '../i18n/sprache.service';
import { AufgabenStand } from './aufgaben-stand';

/**
 * Eine Aufgabe mit Häkchen. Ein Klick auf die Zeile öffnet sie zum Bearbeiten,
 * das Häkchen und der Link zur Akte bleiben davon getrennt.
 */
@Component({
  selector: 'app-aufgabe-zeile',
  imports: [RouterLink, TPipe, SatzPipe, LucideCircleAlert, LucideUndo2],
  template: `
    @let a = aufgabe();
    <label class="haken">
      <input
        type="checkbox"
        [checked]="!!a.erledigtAm"
        [attr.aria-label]="'aufgabeAbhaken' | satz: { text: a.text }"
        (click)="sperre($event)"
        (change)="hake($event)"
      />
    </label>
    <div class="inhalt">
      <button type="button" class="text" (click)="bearbeiten.emit()">{{ a.text }}</button>
      <p class="angaben klein">
        @if (faellig(); as f) {
          <span [class.ueberfaellig]="f.ueberfaellig" [class.heute]="f.heute">
            @if (f.ueberfaellig) {
              <svg lucideCircleAlert size="16"></svg>
            }
            {{ f.text | t }}
          </span>
        }
        <span>
          {{ a.fuer ? ('fuerPerson' | satz: { name: a.fuer }) : ('Für alle' | t) }}
        </span>
        @if (a.mitgliedNr) {
          <a [routerLink]="['/mitglieder', a.mitgliedNr]">{{ a.mitglied }}</a>
        }
      </p>
      @if (a.notiz) {
        <p class="notiz klein">{{ a.notiz }}</p>
      }
      @if (a.erledigtAm) {
        <p class="klein">
          {{ 'erledigtVonAm' | satz: { name: a.erledigtVon, datum: a.erledigtAm } }}
        </p>
      }
    </div>
    @if (mitOeffnen() && a.erledigtAm) {
      <button
        type="button"
        class="knopf oeffnen"
        [title]="'Wieder öffnen' | t"
        [attr.aria-label]="('Wieder öffnen' | t) + ': ' + a.text"
        (click)="oeffneWieder()"
      >
        <svg lucideUndo2></svg>
        <span>{{ 'Wieder öffnen' | t }}</span>
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      gap: 4px;
      margin-inline: -12px;
      border-radius: var(--radius-innen);
      /* Die Schaltfläche des Texts deckt die ganze Zeile ab. */
      position: relative;
    }
    @media (hover: hover) {
      :host:hover {
        background: var(--raised);
      }
    }
    .haken {
      position: relative;
      z-index: 1;
      display: grid;
      flex: none;
      place-items: center;
      align-self: start;
      width: 48px;
      height: 48px;
      cursor: pointer;
    }
    input {
      width: 22px;
      height: 22px;
      margin: 0;
      accent-color: var(--accent);
      cursor: pointer;
    }
    .inhalt {
      flex: 1;
      min-width: 0;
      padding: 11px 12px 11px 0;
      overflow-wrap: anywhere;
      hyphens: auto;
    }
    .text {
      padding: 0;
      border: 0;
      background: none;
      font-weight: 600;
      text-align: left;
    }
    .text::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: var(--radius-innen);
    }
    .text:focus-visible {
      outline: none;
    }
    .text:focus-visible::after {
      outline: 3px solid var(--fokus);
      outline-offset: -3px;
    }
    .oeffnen {
      position: relative;
      z-index: 1;
      flex: none;
      align-self: start;
      min-height: 44px;
      margin-top: 2px;
      padding: 0 16px;
    }
    .angaben {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 12px;
    }
    .angaben a {
      position: relative;
      z-index: 1;
      font-weight: 600;
    }
    @media (max-width: 767px), (pointer: coarse) {
      .angaben a {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
      }
    }
    @media (max-width: 767px) {
      .oeffnen {
        width: 44px;
        padding: 0;
      }
      .oeffnen span {
        display: none;
      }
    }
    .heute {
      font-weight: 600;
      color: var(--accent-hover);
    }
    .ueberfaellig {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-weight: 600;
      color: var(--negative);
    }
    .notiz {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
  `,
})
export class AufgabeZeile {
  private readonly stand = inject(AufgabenStand);
  private readonly sprache = inject(SpracheService);
  private readonly destroyRef = inject(DestroyRef);

  readonly aufgabe = input.required<Aufgabe>();
  readonly bearbeiten = output();
  /** Mit „Wieder öffnen“ bei erledigten. Gelöscht wird nur im Fenster der Aufgabe. */
  readonly mitOeffnen = input(false);
  /** Abgehakt oder wieder geöffnet, und es ist gespeichert. Die Zeile steht in dem Moment noch da. */
  readonly abgehakt = output();
  /** Solange gilt kein zweiter Klick. */
  protected speichert = false;

  protected readonly faellig = computed(() => {
    const { bis, erledigtAm } = this.aufgabe();
    if (!bis) return null;
    const offen = !erledigtAm;
    const istHeute = offen && bis === heute();
    const ueberfaellig = offen && sortierwert(bis) < sortierwert(heute());
    // „Di., 8.12.“, in anderen Jahren das ganze Datum.
    const datum =
      jahrVon(bis) === jahrVon(heute()) ? this.sprache.tagKurz(bis) : formatDatum(parseDatum(bis)!);
    const text: Text = istHeute
      ? 'Heute'
      : ueberfaellig
        ? { satz: 'ueberfaelligSeit', werte: { datum } }
        : datum;
    return { text, heute: istHeute, ueberfaellig };
  });

  /** Ohne Rückgabewert: Bei `false` würde Angular jeden Klick verwerfen. */
  protected sperre(ereignis: Event): void {
    if (this.speichert) ereignis.preventDefault();
  }

  protected hake(ereignis: Event): void {
    const haken = ereignis.target as HTMLInputElement;
    // Hat es nicht geklappt, zeigt das Häkchen wieder den wahren Stand.
    this.speichere(haken.checked, () => (haken.checked = !!this.aufgabe().erledigtAm));
  }

  protected oeffneWieder(): void {
    if (!this.speichert) this.speichere(false);
  }

  private speichere(erledigt: boolean, danach?: () => void): void {
    this.speichert = true;
    this.stand
      .erledige(this.aufgabe(), erledigt)
      .pipe(
        finalize(() => {
          this.speichert = false;
          danach?.();
        }),
      )
      .subscribe(() => {
        // Bis die Antwort kommt, kann die Seite schon verlassen sein.
        if (!this.destroyRef.destroyed) this.abgehakt.emit();
      });
  }
}
