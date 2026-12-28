import { Component, ElementRef, Injector, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { LucideTrash2, LucideX } from '@lucide/angular';
import { map } from 'rxjs';
import { formatDatum, parseDatum } from '../../core/datum';
import { Member, NeueAufgabe, memberKey, memberName } from '../../core/models';
import { AufgabenService, MemberService } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { DialogRahmen } from '../../shared/dialoge';
import { fokusAuf } from '../../shared/fokus';
import { MeldungService } from '../../shared/meldung';
import { MitgliedSuche } from '../../shared/mitglied-suche';
import { datumGueltig, fehler, pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';
import { AufgabeLoescher } from './aufgabe-loescher';
import type { AufgabeDialogDaten } from './aufgabe-oeffner';

const datumOderLeer: ValidatorFn = (control) => (control.value ? datumGueltig(control) : null);

/** Aufgabe anlegen, bearbeiten oder löschen. Schließt mit true, wenn gespeichert wurde. */
@Component({
  selector: 'app-aufgabe-dialog',
  imports: [
    ReactiveFormsModule,
    DialogRahmen,
    MitgliedSuche,
    Textfeld,
    TPipe,
    LucideTrash2,
    LucideX,
  ],
  template: `
    <app-dialog-rahmen
      [titel]="aufgabe ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <div class="feld-raster">
        <app-textfeld
          class="breit"
          label="Aufgabe"
          [control]="form.controls.text"
          [hoechstens]="200"
          [rechtschreibung]="true"
        />
        <div class="feld">
          <label for="fuer">{{ 'Für wen' | t }}</label>
          <select id="fuer" class="eingabe" [formControl]="form.controls.fuerId">
            <option value="">{{ 'Alle' | t }}</option>
            @for (p of personen(); track p.id) {
              <option [value]="p.id">{{ p.name }}</option>
            }
          </select>
        </div>
        <app-textfeld
          label="Bis wann"
          art="datum"
          ergaenzeJahr="naechstes"
          [control]="form.controls.bis"
        />

        @if (mitglied(); as m) {
          <div class="feld breit">
            <span class="beschriftung">{{ 'Mitglied' | t }}</span>
            <div class="gewaehlt">
              <strong>{{ m.name }}</strong>
              <button
                type="button"
                class="knopf still nur-icon"
                [attr.aria-label]="'Anderes Mitglied wählen' | t"
                [title]="'Anderes Mitglied wählen' | t"
                (click)="entferne()"
              >
                <svg lucideX></svg>
              </button>
            </div>
          </div>
        } @else {
          <app-mitglied-suche
            class="breit"
            label="Mitglied"
            platzhalter="Optional"
            [control]="suche"
            [anzahl]="4"
            (gewaehlt)="waehle($event)"
          />
        }

        <div class="feld breit">
          <label for="notiz">{{ 'Notiz' | t }}</label>
          <textarea
            id="notiz"
            class="eingabe"
            maxlength="2000"
            [formControl]="form.controls.notiz"
          ></textarea>
        </div>
        @if (darfLoeschen) {
          <button type="button" class="knopf still absagen" (click)="loeschen()">
            <svg lucideTrash2></svg>
            {{ 'Aufgabe löschen' | t }}
          </button>
        }
      </div>
    </app-dialog-rahmen>
  `,
  // Das gewählte Mitglied und der rote Knopf sehen aus wie im Termin-Dialog.
  styleUrl: '../kalender/termin-dialog.css',
})
export class AufgabeDialog {
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly aufgaben = inject(AufgabenService);
  private readonly members = inject(MemberService);
  private readonly stand = inject(AufgabenStand);
  private readonly meldung = inject(MeldungService);
  private readonly loescher = inject(AufgabeLoescher);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly daten = inject<AufgabeDialogDaten>(DIALOG_DATA);

  protected readonly aufgabe = this.daten.aufgabe;
  protected readonly darfLoeschen = !!this.aufgabe && this.stand.darfLoeschen(this.aufgabe);

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    text: [this.aufgabe?.text ?? '', pflicht],
    fuerId: this.aufgabe?.fuerId ?? '',
    bis: [this.aufgabe?.bis ?? '', datumOderLeer],
    notiz: this.aufgabe?.notiz ?? '',
  });

  protected readonly mitglied = signal(
    this.aufgabe?.mitgliedNr ? { key: this.aufgabe.mitgliedNr, name: this.aufgabe.mitglied } : null,
  );
  /** Wer nur tippt und nichts wählt, soll nicht glauben, das Mitglied sei gespeichert. */
  protected readonly suche = this.fb.control('', ({ value }) =>
    value.trim() ? fehler('Bitte ein Mitglied aus der Liste wählen oder das Feld leeren') : null,
  );

  /** Eine inzwischen inaktive Person bleibt bei ihrer Aufgabe wählbar. */
  protected readonly personen = toSignal(
    this.members.berater().pipe(
      map((alle) => {
        const { fuerId, fuer } = this.aufgabe ?? { fuerId: '', fuer: '' };
        return !fuerId || alle.some((p) => p.id === fuerId)
          ? alle
          : [...alle, { id: fuerId, name: fuer }];
      }),
    ),
    // Bis die Liste da ist, steht schon die gewählte Person darin.
    {
      initialValue: this.daten.aufgabe?.fuerId
        ? [{ id: this.daten.aufgabe.fuerId, name: this.daten.aufgabe.fuer }]
        : [],
    },
  );

  protected readonly einmal = speicherer();
  /** Eigener: Sonst stünde während der Rückfrage schon „Wird gespeichert …“ da. */
  private readonly einmalLoeschen = speicherer();

  protected waehle(m: Member): void {
    this.mitglied.set({ key: memberKey(m), name: memberName(m) });
    this.suche.reset('');
    fokusAuf(this.injector, () => this.host.querySelector('.gewaehlt button'));
  }

  protected entferne(): void {
    this.mitglied.set(null);
    fokusAuf(this.injector, () => this.host.querySelector('app-mitglied-suche input'));
  }

  protected speichern(): void {
    this.form.markAllAsTouched();
    this.suche.markAsTouched();
    if (this.form.invalid || (!this.mitglied() && this.suche.invalid)) return;
    const { text, fuerId, bis, notiz } = this.form.getRawValue();
    const neu: NeueAufgabe = {
      text: text.trim(),
      fuerId,
      bis: bis && formatDatum(parseDatum(bis)!),
      notiz: notiz.trim(),
      mitgliedNr: this.mitglied()?.key ?? '',
    };
    this.einmal(
      () => (this.aufgabe ? this.aufgaben.update(this.aufgabe.id, neu) : this.aufgaben.create(neu)),
      () => this.fertig(),
    );
  }

  protected loeschen(): void {
    this.einmalLoeschen(
      () => this.loescher.loesche(this.aufgabe!),
      () => this.ref.close(true),
    );
  }

  private fertig(): void {
    this.stand.neuLaden();
    this.meldung.zeige('Aufgabe gespeichert');
    this.ref.close(true);
  }
}
