import { Component, computed, inject, input } from '@angular/core';
import { Antrag, beitragSatz } from '../core/antrag';
import { beitragFuer } from '../core/beitraege';
import { GESCHLECHTER } from '../core/models';
import { formatBetrag } from '../core/zahlen';
import { bildeSatz } from '../i18n/saetze';
import { DruckService } from './druck.service';

/** `breite` in Sechsteln der Zeile */
interface Feld {
  label: string;
  wert: string;
  breite: number;
}

/**
 * Der Mitgliedsantrag auf zwei Seiten im A4-Verhältnis: vorne der Antrag, hinten der Datenschutz.
 * Alle Größen hängen an der Breite, daher sehen Vorschau und Druck gleich aus.
 */
@Component({
  selector: 'app-antragsblatt',
  templateUrl: './antragsblatt.html',
  styleUrl: './antragsblatt.css',
})
export class Antragsblatt {
  private readonly druck = inject(DruckService);
  readonly antrag = input.required<Antrag>();
  protected readonly verein = this.druck.verein;
  protected readonly geschlechter = GESCHLECHTER;

  protected readonly beitrag = computed(() => {
    const { satz, werte } = beitragSatz(this.antrag());
    return bildeSatz(satz, 'de', werte);
  });
  protected readonly jahresbeitrag = computed(() => {
    const betrag = beitragFuer(this.antrag().beitragsjahr);
    return betrag === null ? null : formatBetrag(betrag);
  });

  protected readonly person = computed((): Feld[] => {
    const a = this.antrag();
    return [
      { label: 'Titel', wert: a.titel, breite: 1 },
      { label: 'Vorname', wert: a.vorname, breite: 2 },
      { label: 'Nachname', wert: a.nachname, breite: 3 },
      { label: 'SVNR', wert: a.svn, breite: 2 },
      { label: 'Geburtsdatum', wert: a.geburt, breite: 2 },
      { label: 'Staatsbürgerschaft', wert: a.staatsangehoerigkeit, breite: 2 },
      { label: 'Adresse', wert: a.adresse, breite: 4 },
      { label: 'Beratung auf', wert: a.sprache, breite: 2 },
      { label: 'Telefon', wert: a.telefon, breite: 3 },
      { label: 'E-Mail', wert: a.email, breite: 3 },
    ];
  });
  protected readonly dienstgeber = computed((): Feld[] => {
    const a = this.antrag();
    return [
      { label: 'Firmenname', wert: a.dienstgeber, breite: 6 },
      { label: 'Adresse', wert: a.dienstgeberAdresse, breite: 4 },
      { label: 'Telefon', wert: a.dienstgeberTelefon, breite: 2 },
    ];
  });

  constructor() {
    this.druck.mitVerein(() => {});
  }
}
