import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ValidatorFn } from '@angular/forms';
import { LucideDownload, LucideFileText } from '@lucide/angular';
import { csvText } from '../../core/csv';
import { jahrVon, parseDatum, sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { memberNr } from '../../core/models';
import { AuthService, ReportService } from '../../core/services';
import { formatZahl } from '../../core/zahlen';
import { TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { MeldungService } from '../../shared/meldung';
import { datumGueltig, fehler } from '../../shared/pruefungen';
import { Textfeld } from '../../shared/textfeld';
import { Auswertungen } from './auswertungen';

const nichtVorVon: ValidatorFn = (control) => {
  const von = control.parent?.get('von')?.value ?? '';
  const beideGueltig = parseDatum(von) && parseDatum(control.value);
  return beideGueltig && sortierwert(control.value) < sortierwert(von)
    ? fehler('„Bis“ liegt vor „Von“')
    : null;
};

@Component({
  selector: 'app-berichte',
  imports: [Auswertungen, Kopfleiste, Textfeld, TPipe, LucideDownload],
  template: `
    <app-kopfleiste titel="Berichte" [icon]="icon" />
    <div class="seite">
      <header>
        <h1>{{ 'Berichte' | t }}</h1>
        <p>{{ stand() | t }}</p>
      </header>
      <app-auswertungen (fertig)="zahlenFertig.set($event)" />
      <!-- Erst mit den Zahlen, sonst schieben sie die Karte unter der Maus weg. -->
      @if (darfExportieren() && zahlenFertig()) {
        <h2>{{ 'Listen exportieren' | t }}</h2>
        <section class="karte">
          <div class="feld-raster">
            <app-textfeld label="Von" art="datum" [control]="form.controls.von" />
            <app-textfeld label="Bis" art="datum" [control]="form.controls.bis" />
          </div>
          @for (bericht of berichte; track bericht.titel) {
            <div class="zeile">
              <div>
                <h3>{{ bericht.titel | t }}</h3>
                <p class="klein">{{ bericht.inhalt | t }}</p>
              </div>
              <button type="button" class="knopf" (click)="bericht.exportiere()">
                <svg lucideDownload></svg>
                {{ 'Als CSV exportieren' | t }}
                <span class="nur-vorlesen">: {{ bericht.titel | t }}</span>
              </button>
            </div>
          }
        </section>
      }
    </div>
  `,
  styles: `
    header p {
      color: var(--text-2);
    }
    h3 {
      font-size: 17px;
      font-weight: 700;
    }
    /* So breit wie die linke Spalte der Karten darüber */
    @media (min-width: 1360px) {
      .karte {
        max-width: calc((100% - 20px) * 2 / 3);
      }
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

  private readonly sitzung = inject(AuthService).sitzung;
  protected readonly darfExportieren = computed(() => this.sitzung()?.rechte.includes('export'));
  protected readonly zahlenFertig = signal(false);
  protected readonly icon = LucideFileText;
  protected readonly stand = computed((): Text => ({
    satz: 'stand',
    werte: {
      monat: this.sprache.monat(heute()),
      jahr: jahrVon(heute()),
      datum: this.sprache.datumLang(heute()),
    },
  }));
  protected readonly form = inject(NonNullableFormBuilder).group({
    von: [`01.01.${jahrVon(heute())}`, datumGueltig],
    bis: [heute(), [datumGueltig, nichtVorVon]],
  });
  protected readonly berichte = [
    {
      titel: 'Mitgliederdaten',
      inhalt: 'Mitglieder, die in diesem Zeitraum eingetreten sind',
      exportiere: () => this.exportiereMitglieder(),
    },
    {
      titel: 'Zahlungen',
      inhalt: 'Zahlungen mit Zahlungsdatum in diesem Zeitraum',
      exportiere: () => this.exportiereZahlungen(),
    },
  ];

  constructor() {
    const { von, bis } = this.form.controls;
    von.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => bis.updateValueAndValidity());
    // Liegt „Bis“ vor „Von“, steht der Fehler sofort da und nicht erst beim Export.
    bis.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (parseDatum(von.value) && parseDatum(bis.value) && bis.invalid) bis.markAsTouched();
    });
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
    this.reports.members(von, bis).subscribe((mitglieder) =>
      this.lade(
        'Mitgliederdaten',
        spalten,
        mitglieder.map((m) => [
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
        spalten,
        zeilen.map(({ zahlung: z, ...m }) => [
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

  /** Baut die CSV-Datei und startet den Download. */
  private lade(titel: string, spalten: string[], zeilen: string[][]): void {
    if (!zeilen.length) {
      this.meldung.zeige('Keine Einträge im gewählten Zeitraum', 'hinweis');
      return;
    }
    const kopf = spalten.map((spalte) => this.sprache.t(spalte));
    const { von, bis } = this.form.getRawValue();
    const adresse = URL.createObjectURL(
      new Blob([csvText([kopf, ...zeilen])], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = adresse;
    link.download = `${this.sprache.t(titel).replaceAll(' ', '-')}_${von}-${bis}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(adresse));

    this.meldung.zeige({
      satz: zeilen.length === 1 ? 'exportiertEins' : 'exportiert',
      werte: { n: formatZahl(zeilen.length) },
    });
  }
}
