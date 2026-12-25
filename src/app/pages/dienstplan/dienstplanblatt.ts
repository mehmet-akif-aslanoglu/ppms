import { Component, input } from '@angular/core';
import { LucideCheck } from '@lucide/angular';
import { Berater, Sperre } from '../../core/models';
import { TPipe } from '../../i18n/pipes';

/** Ein Tag auf dem Blatt, so wie er gerade auf der Seite steht. */
export interface Blatttag {
  datum: string;
  titel: string;
  /** null heißt noch nicht eingetragen. */
  anwesend: Berater[] | null;
  da: string[];
  rezeptionId: string;
  /** Noch nicht gespeichert. Das steht dann auch auf dem Papier. */
  geaendert: boolean;
  /** Die ganztägige Sperre, falls es eine gibt. */
  zu: Sperre | undefined;
  /** Sperren für einzelne Stunden. */
  teilweise: Sperre[];
}

/** Eine Woche des Dienstplans als Papierblatt. Gibt es nur, solange gedruckt wird. */
@Component({
  selector: 'app-dienstplanblatt',
  imports: [LucideCheck, TPipe],
  templateUrl: './dienstplanblatt.html',
  styleUrl: './dienstplanblatt.css',
  host: { class: 'druckblatt' },
})
export class Dienstplanblatt {
  readonly zeitraum = input.required<string>();
  readonly tage = input.required<Blatttag[]>();

  /** Die Zeilen, wie auf der Seite. */
  readonly personen = input.required<Berater[]>();
}
