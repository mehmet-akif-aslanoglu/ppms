import { Injectable, effect, signal } from '@angular/core';
import { parseDatum } from '../core/datum';
import { ZUSATZ_TR } from '../zusatz';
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
    return this.sprache() === 'tr' ? (TR[text] ?? ZUSATZ_TR[text] ?? text) : text;
  }

  satz(name: SatzName, werte: Werte): string {
    return bildeSatz(name, this.sprache(), werte);
  }

  /** „10. Dezember 2026“ oder „10 Aralık 2026“ */
  datumLang(datum: string): string {
    return this.datumMit(datum, { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /** „Do., 10.12.“ oder „10.12. Per“ */
  tagKurz(datum: string): string {
    // Der Browser schriebe türkisch „10/12 Per“.
    if (this.sprache() === 'tr') {
      const [tag, monat] = datum.split('.').map(Number);
      return `${tag}.${monat}. ${this.wochentag(datum, 'short')}`;
    }
    return this.datumMit(datum, { weekday: 'short', day: 'numeric', month: 'numeric' });
  }

  /** „Donnerstag, 10. Dezember 2026“ */
  tagLang(datum: string): string {
    return this.datumMit(datum, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  /** „7.–11. Dezember 2026“, über zwei Monate kurz: „30. Nov. – 5. Dez. 2026“ */
  spanne(von: string, bis: string): string {
    const einMonat = von.slice(3) === bis.slice(3);
    return new Intl.DateTimeFormat(this.sprache() === 'tr' ? 'tr-TR' : 'de-AT', {
      day: 'numeric',
      month: einMonat ? 'long' : 'short',
      year: 'numeric',
    }).formatRange(parseDatum(von)!, parseDatum(bis)!);
  }

  /** „Dezember 2026“ */
  monatJahr(datum: string): string {
    return this.datumMit(datum, { month: 'long', year: 'numeric' });
  }

  /** „Donnerstag“ oder kurz „Do.“ */
  wochentag(datum: string, laenge: 'long' | 'short' = 'long'): string {
    return this.datumMit(datum, { weekday: laenge });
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
