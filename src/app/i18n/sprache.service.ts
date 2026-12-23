import { Injectable, effect, signal } from '@angular/core';
import { parseDatum } from '../core/datum';
import { SatzName, Sprache, Werte, bildeSatz } from './saetze';
import { TR } from './tr';

/**
 * Ein Text, der erst bei der Anzeige übersetzt wird:
 * entweder ein deutscher Wörterbuch-Eintrag oder ein ganzer Satz mit Platzhaltern.
 */
export type Text = string | { satz: SatzName; werte: Werte };

const SPEICHER = 'ppms.sprache';

/** Alle Methoden lesen das Signal `sprache`, dadurch wechselt die Anzeige sofort und ohne Neuladen. */
@Injectable({ providedIn: 'root' })
export class SpracheService {
  readonly sprache = signal<Sprache>(localStorage.getItem(SPEICHER) === 'tr' ? 'tr' : 'de');

  constructor() {
    effect(() => {
      document.documentElement.lang = this.sprache();
      localStorage.setItem(SPEICHER, this.sprache());
    });
  }

  t(text: Text): string {
    if (typeof text !== 'string') return this.satz(text.satz, text.werte);
    return this.sprache() === 'tr' ? (TR[text] ?? text) : text;
  }

  satz(name: SatzName, werte: Werte): string {
    return bildeSatz(name, this.sprache(), werte);
  }

  /** „10. Dezember 2026“ oder „10 Aralık 2026“ */
  datumLang(datum: string): string {
    return this.datumMit(datum, { day: 'numeric', month: 'long', year: 'numeric' });
  }

  monat(datum: string): string {
    return this.datumMit(datum, { month: 'long' });
  }

  /** „+6 %“ oder auf Türkisch „+%6“ */
  prozent(anteil: number, mitVorzeichen = false): string {
    return new Intl.NumberFormat(this.sprache() === 'tr' ? 'tr-TR' : 'de-DE', {
      style: 'percent',
      signDisplay: mitVorzeichen ? 'exceptZero' : 'auto',
    }).format(anteil);
  }

  private datumMit(datum: string, format: Intl.DateTimeFormatOptions): string {
    const sprachcode = this.sprache() === 'tr' ? 'tr-TR' : 'de-AT';
    return new Intl.DateTimeFormat(sprachcode, format).format(parseDatum(datum)!);
  }
}
