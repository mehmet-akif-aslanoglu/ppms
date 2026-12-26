import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ValidatorFn } from '@angular/forms';
import { LucideDownload, LucideFileText } from '@lucide/angular';
import { csvText } from '../../core/csv';
import { jahrVon, parseDatum, sortierwert } from '../../core/datum';
import { IST_DEMO } from '../../core/demo';
import { heute } from '../../core/heute';
import { memberNr } from '../../core/models';
import { ReportService } from '../../core/services';
import { formatZahl } from '../../core/zahlen';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { MeldungService } from '../../shared/meldung';
import { datumGueltig, fehler } from '../../shared/pruefungen';
import { Textfeld } from '../../shared/textfeld';
import { Auswertungen } from './auswertungen';

/** Merkt sich in diesem Browser, dass jemand den Hinweis zum Protokoll nicht mehr sehen will. */
const HINWEIS_AUS = 'ppms.exporthinweis-aus';

const nichtVorVon: ValidatorFn = (control) => {
  const von = control.parent?.get('von')?.value ?? '';
  const beideGueltig = parseDatum(von) && parseDatum(control.value);
  return beideGueltig && sortierwert(control.value) < sortierwert(von)
    ? fehler('„Bis“ liegt vor „Zeitraum von“')
    : null;
};

@Component({
  selector: 'app-berichte',
  imports: [Auswertungen, Kopfleiste, Textfeld, TPipe, LucideDownload],
  template: `
    <app-kopfleiste titel="Berichte" [icon]="icon" />
    <div class="seite">
      <h1>{{ 'Berichte' | t }}</h1>
      <app-auswertungen />
      <section class="karte">
        <div class="feld-raster">
          <app-textfeld label="Zeitraum von" art="datum" [control]="form.controls.von" />
          <app-textfeld label="bis" art="datum" [control]="form.controls.bis" />
        </div>
        @if (hinweis()) {
          <div class="hinweis">
            <p class="klein">{{ 'Exporte werden im Protokoll festgehalten.' | t }}</p>
            <button type="button" class="knopf still" (click)="hinweisAus()">
              {{ 'Nicht mehr anzeigen' | t }}
            </button>
          </div>
        }
        @for (bericht of berichte; track bericht.titel) {
          <div class="zeile">
            <div>
              <h2>{{ bericht.titel | t }}</h2>
              <p class="klein">{{ 'Exportiert für den gewählten Zeitraum' | t }}</p>
            </div>
            <button type="button" class="knopf" (click)="bericht.exportiere()">
              <svg lucideDownload></svg>
              {{ 'Als CSV exportieren' | t }}
              <span class="nur-vorlesen">: {{ bericht.titel | t }}</span>
            </button>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .karte {
      max-width: 820px;
    }
    .hinweis {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0 8px;
      margin-top: 12px;
    }
    .zeile {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px 20px;
      margin-top: 20px;
      padding-top: 20px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class Berichte {
  private readonly reports = inject(ReportService);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);

  /** In der Demo gibt es kein Protokoll. */
  protected readonly hinweis = signal(!IST_DEMO && !localStorage.getItem(HINWEIS_AUS));
  protected readonly icon = LucideFileText;
  protected readonly form = inject(NonNullableFormBuilder).group({
    von: [`01.01.${jahrVon(heute())}`, datumGueltig],
    bis: [heute(), [datumGueltig, nichtVorVon]],
  });
  protected readonly berichte = [
    { titel: 'Mitgliederdaten', exportiere: () => this.exportiereMitglieder() },
    { titel: 'Zahlungen', exportiere: () => this.exportiereZahlungen() },
  ];

  constructor() {
    const { von, bis } = this.form.controls;
    von.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => bis.updateValueAndValidity());
  }

  protected hinweisAus(): void {
    localStorage.setItem(HINWEIS_AUS, '1');
    this.hinweis.set(false);
  }

  private exportiereMitglieder(): void {
    if (!this.zeitraumStimmt()) return;
    const { von, bis } = this.form.getRawValue();
    const spalten = [
      'Mitgliedsnr.',
      'Vorname',
      'Nachname',
      'Geburtsdatum',
      'SVN',
      'Adresse',
      'Mobil',
      'E-Mail',
      'Mitglied seit',
      'Status',
    ];
    this.reports.members(von, bis).subscribe((zeilen) =>
      this.lade(
        'Mitgliederdaten',
        `${von}-${bis}`,
        spalten,
        zeilen.map((m) => [
          memberNr(m),
          m.vorname,
          m.nachname,
          m.geburt,
          m.svn,
          m.adresse,
          m.mobil,
          m.email,
          m.seit,
          this.sprache.t(m.status),
        ]),
      ),
    );
  }

  private exportiereZahlungen(): void {
    if (!this.zeitraumStimmt()) return;
    const { von, bis } = this.form.getRawValue();
    const spalten = [
      'Mitgliedsnr.',
      'Vorname',
      'Nachname',
      'Beitragsjahr',
      'Zahlungsdatum',
      'Betrag',
      'Zahlungsart',
    ];
    this.reports.payments(von, bis).subscribe((zeilen) =>
      this.lade(
        'Zahlungen',
        `${von}-${bis}`,
        spalten,
        zeilen.map(({ member: m, zahlung: z }) => [
          memberNr(m),
          m.vorname,
          m.nachname,
          String(z.jahr),
          z.datum,
          z.betrag.toFixed(2).replace('.', ','),
          this.sprache.t(z.art),
        ]),
      ),
    );
  }

  private zeitraumStimmt(): boolean {
    this.form.markAllAsTouched();
    return this.form.valid;
  }

  /**
   * Baut die CSV-Datei und startet den Download. Den Zeitraum gibt der Klick mit: Bis die Antwort
   * da ist, kann im Formular schon etwas anderes stehen.
   */
  private lade(titel: string, zeitraum: string, spalten: string[], zeilen: string[][]): void {
    if (!zeilen.length) {
      this.meldung.zeige('Keine Einträge im gewählten Zeitraum', 'hinweis');
      return;
    }
    const kopf = spalten.map((spalte) => this.sprache.t(spalte));
    const adresse = URL.createObjectURL(
      new Blob([csvText([kopf, ...zeilen])], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = adresse;
    link.download = `${this.sprache.t(titel).replaceAll(' ', '-')}_${zeitraum}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(adresse));

    this.meldung.zeige({
      satz: zeilen.length === 1 ? 'exportiertEins' : 'exportiert',
      werte: { n: formatZahl(zeilen.length) },
    });
  }
}
