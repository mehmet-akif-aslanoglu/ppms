import { Pipe, PipeTransform, inject } from '@angular/core';
import { formatBetrag, formatZahl } from '../core/zahlen';
import { SatzName, Werte } from './saetze';
import { SpracheService, Text } from './sprache.service';

// Die Sprach-Pipes sind nicht „pure“, damit sie beim Umschalten der Sprache neu rechnen.

/** Übersetzt ein Wort oder einen festen Text: {{ 'Mitglieder' | t }} */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private readonly sprache = inject(SpracheService);
  transform(text: Text): string {
    return this.sprache.t(text);
  }
}

/** Übersetzt einen ganzen Satz: {{ 'seitJahr' | satz: { jahr: 2019 } }} */
@Pipe({ name: 'satz', pure: false })
export class SatzPipe implements PipeTransform {
  private readonly sprache = inject(SpracheService);
  transform(name: SatzName, werte: Werte): string {
    return this.sprache.satz(name, werte);
  }
}

/** 8742 wird zu 8.742 */
@Pipe({ name: 'zahl' })
export class ZahlPipe implements PipeTransform {
  transform(n: number): string {
    return formatZahl(n);
  }
}

/** 20 wird zu 20,00 € */
@Pipe({ name: 'betrag' })
export class BetragPipe implements PipeTransform {
  transform(n: number): string {
    return formatBetrag(n);
  }
}
