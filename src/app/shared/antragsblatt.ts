import { Component, computed, input } from '@angular/core';
import { Antrag, beitragSatz } from '../core/antrag';
import { GESCHLECHTER } from '../core/models';
import { TPipe } from '../i18n/pipes';

/** Das Papierblatt im A4-Verhältnis. Alle Größen hängen an der Breite, daher sehen Vorschau und Druck gleich aus. */
@Component({
  selector: 'app-antragsblatt',
  imports: [TPipe],
  templateUrl: './antragsblatt.html',
  styleUrl: './antragsblatt.css',
})
export class Antragsblatt {
  readonly antrag = input.required<Antrag>();
  protected readonly geschlechter = GESCHLECHTER;
  protected readonly beitrag = computed(() => beitragSatz(this.antrag()));
  protected readonly zeilenOben = computed(() => {
    const a = this.antrag();
    return [
      { label: 'Vorname', wert: a.vorname },
      { label: 'Nachname', wert: a.nachname },
      { label: 'Geburtsdatum', wert: a.geburt },
      { label: 'SVN', wert: a.svn },
    ];
  });
  protected readonly zeilenUnten = computed(() => {
    const a = this.antrag();
    return [
      { label: 'Adresse', wert: a.adresse },
      { label: 'Telefon', wert: a.telefon },
      { label: 'E-Mail', wert: a.email },
      { label: 'Sprache', wert: a.sprache },
    ];
  });
}
