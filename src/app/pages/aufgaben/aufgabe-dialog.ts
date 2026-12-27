import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { LucideTrash2, LucideX } from '@lucide/angular';
import { map, of, switchMap } from 'rxjs';
import { formatDatum, parseDatum } from '../../core/datum';
import { Member, NeueAufgabe, memberKey, memberName, memberNr } from '../../core/models';
import { AufgabenService, AuthService, MemberService } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { DIALOG, DialogRahmen, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { datumGueltig, fehler, pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';
import type { AufgabeDialogDaten } from './aufgabe-oeffner';

const datumOderLeer: ValidatorFn = (control) => (control.value ? datumGueltig(control) : null);

/** Aufgabe anlegen, bearbeiten oder löschen. Schließt mit true, wenn gespeichert wurde. */
@Component({
  selector: 'app-aufgabe-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld, TPipe, LucideTrash2, LucideX],
  template: `
    <app-dialog-rahmen
      [titel]="aufgabe ? 'Aufgabe bearbeiten' : 'Aufgabe anlegen'"
      (speichern)="speichern()"
    >
      <div class="feld-raster">
        <app-textfeld
          class="breit"
          label="Aufgabe"
          [control]="form.controls.text"
          [hoechstens]="200"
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
        <app-textfeld label="Bis wann" art="datum" [control]="form.controls.bis" />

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
                (click)="mitglied.set(null)"
              >
                <svg lucideX></svg>
              </button>
            </div>
          </div>
        } @else {
          <div class="breit person">
            <app-textfeld label="Mitglied" platzhalter="Optional" [control]="suche" />
            @if (treffer().length) {
              <ul [attr.aria-label]="'Mitglieder' | t">
                @for (m of treffer(); track m.year + '-' + m.num) {
                  <li>
                    <button type="button" (click)="waehle(m)">
                      <strong>{{ mitgliedName(m) }}</strong>
                      <span class="klein">{{ nr(m) }}</span>
                    </button>
                  </li>
                }
              </ul>
            }
          </div>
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
  // Mitgliedersuche und der rote Knopf sehen aus wie im Termin-Dialog.
  styleUrl: '../kalender/termin-dialog.css',
})
export class AufgabeDialog {
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly dialog = inject(Dialog);
  private readonly aufgaben = inject(AufgabenService);
  private readonly members = inject(MemberService);
  private readonly stand = inject(AufgabenStand);
  private readonly meldung = inject(MeldungService);
  private readonly sprache = inject(SpracheService);
  private readonly sitzung = inject(AuthService).sitzung();
  private readonly daten = inject<AufgabeDialogDaten>(DIALOG_DATA);

  protected readonly aufgabe = this.daten.aufgabe;
  protected readonly nr = memberNr;
  protected readonly mitgliedName = memberName;
  protected readonly darfLoeschen =
    !!this.aufgabe &&
    (this.aufgabe.angelegtVonId === this.sitzung?.id ||
      !!this.sitzung?.rechte.includes('fremdes_loeschen'));

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    text: [this.aufgabe?.text ?? this.daten.text ?? '', pflicht],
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
  protected readonly treffer = toSignal(
    this.suche.valueChanges.pipe(
      switchMap((text) => (text.trim().length < 2 ? of([]) : this.members.search(text))),
      map((mitglieder) => mitglieder.slice(0, 4)),
    ),
    { initialValue: [] as Member[] },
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

  private readonly einmal = speicherer();

  protected waehle(m: Member): void {
    this.mitglied.set({ key: memberKey(m), name: memberName(m) });
    this.suche.reset('');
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
      () => this.fertig('Aufgabe gespeichert'),
    );
  }

  protected loeschen(): void {
    const { id, text } = this.aufgabe!;
    const frage: Rueckfrage = {
      titel: 'Aufgabe löschen?',
      text: { satz: 'aufgabeLoeschenFrage', werte: { text } },
      knopf: 'Löschen',
    };
    this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        data: frage,
        ariaLabel: this.sprache.t(frage.titel),
      })
      .closed.subscribe((ja) => {
        if (!ja) return;
        this.einmal(
          () => this.aufgaben.remove(id),
          () => this.fertig('Aufgabe gelöscht'),
        );
      });
  }

  private fertig(text: string): void {
    this.stand.neuLaden();
    this.meldung.zeige(text);
    this.ref.close(true);
  }
}
