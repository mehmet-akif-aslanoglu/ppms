import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ValidatorFn } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideDownload, LucideHistory } from '@lucide/angular';
import {
  BehaviorSubject,
  catchError,
  debounceTime,
  defaultIfEmpty,
  finalize,
  of,
  switchMap,
} from 'rxjs';
import { csvText } from '../../core/csv';
import { parseDatum, sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { ProtokollEintrag, memberKey, memberNr } from '../../core/models';
import { PRO_SEITE, ProtokollService } from '../../core/services';
import { formatZahl } from '../../core/zahlen';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Blaettern } from '../../shared/blaettern';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
import { MeldungService } from '../../shared/meldung';
import { datumGueltig, fehler } from '../../shared/pruefungen';
import { Textfeld } from '../../shared/textfeld';

/** Die übrigen Aktionen sagen schon selbst, worum es geht, z. B. „Zahlung eingetragen“. */
const TEXTE: Record<string, string> = {
  angelegt: 'Mitglied angelegt',
  geöffnet: 'Akte geöffnet',
  gelöscht: 'Mitglied gelöscht',
};

/** Wie beim Export der Berichte. */
const nichtVorVon: ValidatorFn = (control) => {
  const von = control.parent?.get('von')?.value ?? '';
  const beideGueltig = parseDatum(von) && parseDatum(control.value);
  return beideGueltig && sortierwert(control.value) < sortierwert(von)
    ? fehler('„Bis“ liegt vor „Zeitraum von“')
    : null;
};

/** Wer wann welche Akte geöffnet, geändert oder gelöscht hat. Von hier geht es direkt zur Akte. */
@Component({
  selector: 'app-protokoll',
  imports: [RouterLink, Kopfleiste, Blaettern, Ladefehler, Laedt, Textfeld, TPipe, LucideDownload],
  template: `
    <app-kopfleiste titel="Protokoll" [icon]="icon" />

    <div class="seite">
      <h1>{{ 'Protokoll' | t }}</h1>

      <form class="karte" role="search" (submit)="$event.preventDefault()">
        <app-textfeld label="Mitgliedsnr." platzhalter="JJJJ 000000" [control]="nr" />
      </form>

      @if (liste(); as l) {
        <section #anfang class="karte tabellen-karte">
          @if (l.eintraege.length) {
            <table class="tabelle als-karten">
              <thead>
                <tr>
                  <th scope="col">{{ 'Zeitpunkt' | t }}</th>
                  <th scope="col">{{ 'Mitarbeiter:in' | t }}</th>
                  <th scope="col">{{ 'Aktion' | t }}</th>
                  <th scope="col">{{ 'Mitglied' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (e of l.eintraege; track e.id) {
                  <tr>
                    <td class="nowrap" [attr.data-titel]="'Zeitpunkt' | t">
                      {{ e.datum }} {{ e.zeit }}
                    </td>
                    <td [attr.data-titel]="'Mitarbeiter:in' | t">{{ e.person }}</td>
                    <td [attr.data-titel]="'Aktion' | t">{{ text(e.aktion) | t }}</td>
                    @if (nummer(e); as n) {
                      <td class="kartentitel">
                        <span class="mitglied">
                          @if (e.mitglied) {
                            <a [routerLink]="['/mitglieder', key(n)]">{{ e.mitglied }}</a>
                          } @else {
                            {{ 'Gelöschtes Mitglied' | t }}
                          }
                          <span class="klein">{{ n.year }} {{ n.num }}</span>
                        </span>
                      </td>
                    } @else {
                      <td class="ohne-mitglied">–</td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="leer">{{ 'Keine Einträge' | t }}</p>
          }
        </section>

        <app-blaettern [seite]="l.seite" [seiten]="seiten()" (wechsel)="blaettere($event)" />
      } @else if (liste() === null) {
        <app-ladefehler class="karte" (nochmal)="neuLaden()" />
      } @else {
        <app-laedt />
      }

      @if (liste() !== undefined) {
        <section class="karte export">
          <div class="feld-raster">
            <app-textfeld label="Zeitraum von" art="datum" [control]="zeitraum.controls.von" />
            <app-textfeld label="bis" art="datum" [control]="zeitraum.controls.bis" />
          </div>
          <div class="zeile">
            <p class="klein">
              {{
                'Exportiert alle Einträge im Zeitraum, egal welche Mitgliedsnummer oben steht.' | t
              }}
            </p>
            <button type="button" class="knopf" [disabled]="laedt()" (click)="exportiere()">
              <svg lucideDownload></svg>
              {{ 'Als CSV exportieren' | t }}
            </button>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    form app-textfeld {
      max-width: 320px;
    }
    .zeile {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px 20px;
      margin-top: 16px;
    }
    .zeile p {
      flex: 1 1 240px;
    }
    .mitglied {
      display: grid;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    a {
      font-weight: 600;
      color: var(--text);
    }
    .leer {
      padding: 48px 24px;
      text-align: center;
      color: var(--text-2);
    }
    @media (max-width: 767px) {
      .kartentitel {
        order: -1;
      }
      .tabelle .ohne-mitglied {
        display: none;
      }
    }
  `,
})
export class Protokoll {
  private readonly service = inject(ProtokollService);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);

  protected readonly icon = LucideHistory;
  protected readonly key = memberKey;
  protected readonly text = (aktion: string): string => TEXTE[aktion] ?? aktion;
  /** Der Export des Protokolls gehört zu keinem Mitglied, dann null. */
  protected readonly nummer = ({ year, num }: ProtokollEintrag) =>
    year === null || num === null ? null : { year, num };
  protected readonly nr = new FormControl('', { nonNullable: true });

  protected readonly zeitraum = inject(NonNullableFormBuilder).group({
    von: [`01.${heute().slice(3)}`, datumGueltig],
    bis: [heute(), [datumGueltig, nichtVorVon]],
  });
  protected readonly laedt = signal(false);

  private readonly wahl = new BehaviorSubject({ nr: '', seite: 1 });
  /** undefined, solange zum ersten Mal geladen wird, und null, wenn das nicht geklappt hat. */
  protected readonly liste = toSignal(
    this.wahl.pipe(
      switchMap(({ nr, seite }) =>
        this.service.list(nr, seite).pipe(
          // Bei einem Ausfall endet das Laden ohne Wert.
          defaultIfEmpty(null),
          catchError(() => of(null)),
        ),
      ),
    ),
  );
  protected readonly seiten = computed(() => Math.ceil((this.liste()?.anzahl ?? 0) / PRO_SEITE));
  private readonly anfang = viewChild<ElementRef<HTMLElement>>('anfang');

  constructor() {
    this.nr.valueChanges
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((nr) => this.wahl.next({ nr, seite: 1 }));
    const { von, bis } = this.zeitraum.controls;
    von.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => bis.updateValueAndValidity());
    // Liegt „Bis“ vor „Von“, steht der Fehler sofort da und nicht erst beim Export.
    bis.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (parseDatum(von.value) && parseDatum(bis.value) && bis.invalid) bis.markAsTouched();
    });
  }

  protected neuLaden(): void {
    this.wahl.next(this.wahl.value);
  }

  protected blaettere(seite: number): void {
    this.wahl.next({ nr: this.nr.value, seite });
    this.anfang()?.nativeElement.scrollIntoView?.();
  }

  protected exportiere(): void {
    this.zeitraum.markAllAsTouched();
    if (this.zeitraum.invalid || this.laedt()) return;
    const { von, bis } = this.zeitraum.getRawValue();
    this.laedt.set(true);
    this.service
      .exportieren(von, bis)
      .pipe(finalize(() => this.laedt.set(false)))
      .subscribe((eintraege) => {
        // Der Export steht jetzt selbst im Protokoll, auch ein leerer.
        this.neuLaden();
        if (!eintraege.length) {
          this.meldung.zeige('Keine Einträge im gewählten Zeitraum', 'hinweis');
          return;
        }
        this.lade(eintraege, `${this.sprache.t('Protokoll')}_${von}-${bis}.csv`);
      });
  }

  /** Baut die CSV-Datei wie bei den Berichten, mit genau dem, was auch die Seite zeigt. */
  private lade(eintraege: ProtokollEintrag[], dateiname: string): void {
    const spalten = ['Zeitpunkt', 'Mitarbeiter:in', 'Aktion', 'Mitglied', 'Mitgliedsnr.'];
    const zeilen = eintraege.map((e) => {
      const nummer = this.nummer(e);
      return [
        `${e.datum} ${e.zeit}`,
        e.person,
        this.sprache.t(this.text(e.aktion)),
        e.mitglied || (nummer ? this.sprache.t('Gelöschtes Mitglied') : ''),
        nummer ? memberNr(nummer) : '',
      ];
    });
    const kopf = spalten.map((spalte) => this.sprache.t(spalte));
    const adresse = URL.createObjectURL(
      new Blob([csvText([kopf, ...zeilen])], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = adresse;
    link.download = dateiname.replaceAll(' ', '-');
    link.click();
    setTimeout(() => URL.revokeObjectURL(adresse));

    this.meldung.zeige({
      satz: eintraege.length === 1 ? 'exportiertEins' : 'exportiert',
      werte: { n: formatZahl(eintraege.length) },
    });
  }
}
