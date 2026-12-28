import {
  Component,
  ElementRef,
  Injector,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { _IdGenerator } from '@angular/cdk/a11y';
import { LucideCalendarDays, LucideEye, LucideEyeOff } from '@lucide/angular';
import { map, startWith, switchMap } from 'rxjs';
import { ergaenzeJahr, formatDatum, parseDatum, punkteBeimTippen } from '../core/datum';
import { heute } from '../core/heute';
import { formatSvn, leerzeichenBeimTippen } from '../core/svn';
import { formatBetragFeld, parseBetrag } from '../core/zahlen';
import { TPipe } from '../i18n/pipes';
import { SpracheService, Text } from '../i18n/sprache.service';
import { pflicht } from './pruefungen';

type FeldArt = 'text' | 'passwort' | 'datum' | 'svn' | 'betrag' | 'tel' | 'email';

/** Bringt die Eingabe beim Verlassen des Feldes und bei Enter in die übliche Schreibweise. */
const ORDNEN: Partial<Record<FeldArt, (text: string) => string>> = {
  datum: (text) => {
    const datum = parseDatum(text);
    return datum ? formatDatum(datum) : text;
  },
  // Das beim Tippen gesetzte Leerzeichen bleibt am Ende nicht stehen.
  svn: (text) => formatSvn(text.trim()),
  betrag: (text) => {
    const betrag = parseBetrag(text);
    return betrag === null ? text : formatBetragFeld(betrag);
  },
};
const PLATZHALTER: Partial<Record<FeldArt, string>> = {
  datum: 'TT.MM.JJJJ',
  svn: '0000 TTMMJJ',
};
const TASTATUR: Partial<Record<FeldArt, string>> = {
  datum: 'numeric',
  svn: 'numeric',
  betrag: 'decimal',
  email: 'email',
};

/** Was beim Tippen von selbst dazukommt. */
const BEIM_TIPPEN: Partial<Record<FeldArt, (text: string) => string>> = {
  datum: punkteBeimTippen,
  svn: leerzeichenBeimTippen,
};
/** Danach richtet sich am Handy die Tastatur. Alles andere ist ein Textfeld. */
const TYP: Partial<Record<FeldArt, string>> = {
  passwort: 'password',
  tel: 'tel',
};

/** Für ein Feld mit einer Trefferliste darunter, siehe mitglied-suche.ts. */
interface Kombi {
  /** Die id der Liste. */
  liste: string;
  /** Die id des markierten Treffers. */
  aktiv: string | null;
  offen: boolean;
}

/** Beschriftung, Eingabefeld und Fehlermeldung in einem. */
@Component({
  selector: 'app-textfeld',
  imports: [ReactiveFormsModule, TPipe, LucideCalendarDays, LucideEye, LucideEyeOff],
  host: { class: 'feld' },
  template: `
    <label [for]="id">
      {{ label() | t }}
      @if (verlangt()) {
        <span aria-hidden="true">*</span>
      }
    </label>
    <div class="zeile">
      <input
        #feld
        class="eingabe"
        [class.mit-knopf]="mitKalender() || art() === 'passwort'"
        [id]="id"
        [type]="typ()"
        [formControl]="control()"
        [placeholder]="platzhalterText() | t"
        [attr.inputmode]="tastatur()"
        [attr.maxlength]="hoechstens()"
        [attr.autocomplete]="autocomplete()"
        [attr.aria-required]="verlangt() ? true : null"
        [attr.aria-invalid]="fehler() ? true : null"
        [attr.aria-describedby]="beschreibung()"
        [attr.spellcheck]="rechtschreibung()"
        [attr.autocorrect]="rechtschreibung() ? 'on' : 'off'"
        [attr.autocapitalize]="grossschreibung()"
        [attr.role]="kombi() ? 'combobox' : null"
        [attr.aria-autocomplete]="kombi() ? 'list' : null"
        [attr.aria-expanded]="kombi()?.offen"
        [attr.aria-controls]="kombi()?.liste"
        [attr.aria-activedescendant]="kombi()?.aktiv"
        (input)="beimTippen($event)"
        (blur)="ordne()"
        (keydown.enter)="ordne()"
        (keydown.control.enter)="ordne()"
        (keydown.meta.enter)="ordne()"
        (focus)="markiereBetrag()"
        (mousedown)="merkeKlick()"
        (mouseup)="nachKlick()"
      />
      @if (mitKalender()) {
        <button
          type="button"
          class="knopf still nur-icon"
          aria-haspopup="dialog"
          [attr.aria-label]="('Kalender öffnen' | t) + ': ' + (label() | t)"
          (click)="oeffneKalender($event)"
        >
          <svg lucideCalendarDays></svg>
        </button>
      }
      @if (art() === 'passwort') {
        <!-- Ohne preventDefault ginge der Fokus beim Klick aus dem Feld. -->
        <button
          type="button"
          class="knopf still nur-icon"
          [attr.aria-label]="'Passwort anzeigen' | t"
          [title]="'Passwort anzeigen' | t"
          [attr.aria-pressed]="zeigtPasswort()"
          (mousedown)="$event.preventDefault()"
          (click)="zeigtPasswort.set(!zeigtPasswort())"
        >
          @if (zeigtPasswort()) {
            <svg lucideEyeOff></svg>
          } @else {
            <svg lucideEye></svg>
          }
        </button>
      }
    </div>
    @if (fehler(); as text) {
      <p class="feld-fehler" [id]="id + '-fehler'">{{ text | t }}</p>
    } @else if (warnung(); as text) {
      <p class="feld-warnung" [id]="id + '-warnung'">{{ text | t }}</p>
    } @else if (hinweis(); as text) {
      <p class="klein" [id]="id + '-hinweis'">{{ text | t }}</p>
    }
  `,
  styles: `
    .zeile {
      position: relative;
    }
    .mit-knopf {
      padding-right: 52px;
    }
    .zeile .knopf {
      position: absolute;
      inset: 0 0 0 auto;
      color: var(--accent);
    }
  `,
})
export class Textfeld {
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly art = input<FeldArt>('text');
  readonly platzhalter = input('');
  /** So viele Zeichen passen hinein. */
  readonly hoechstens = input<number>();
  readonly autocomplete = input('off');
  /** Am Handy kommen nur Ziffern, z. B. bei der PLZ. */
  readonly ziffern = input(false);
  /** Beim Datum: ein Knopf für den kleinen Kalender. Beim Geburtsdatum wäre das Blättern zu weit. */
  readonly kalender = input(true);
  /** Steht unter dem Feld, hält aber nichts auf. */
  readonly warnung = input<Text | null>(null);
  /** Ein ruhiger Text unter dem Feld, solange es keinen Fehler und keine Warnung gibt. */
  readonly hinweis = input<Text | null>(null);
  /** Beim Datum: Fehlt das Jahr, ergänzt es das Feld beim Verlassen, siehe core/datum.ts. */
  readonly ergaenzeJahr = input<'' | 'naechstes' | 'vergangenes'>('');
  /** Im kleinen Kalender: Warum ein Tag nicht passt. Er ist dann blass, lässt sich aber wählen. */
  readonly tagHinweis = input<((datum: string) => string | null) | null>(null);
  /** Nur für ganze Sätze. Namen würden sonst rot unterringelt oder am Handy geändert. */
  readonly rechtschreibung = input(false);
  /** Am Handy beginnt jedes Wort groß, z. B. bei Namen. */
  readonly gross = input<'words' | null>(null);
  readonly kombi = input<Kombi | null>(null);

  protected readonly id = inject(_IdGenerator).getId('feld-');
  protected readonly platzhalterText = computed(
    () => this.platzhalter() || PLATZHALTER[this.art()] || '',
  );
  protected readonly zeigtPasswort = signal(false);
  protected readonly typ = computed(() =>
    this.zeigtPasswort() ? 'text' : (TYP[this.art()] ?? 'text'),
  );
  protected readonly grossschreibung = computed(() =>
    ['email', 'passwort'].includes(this.art()) ? 'none' : this.gross(),
  );
  protected readonly tastatur = computed(() =>
    this.ziffern() ? 'numeric' : (TASTATUR[this.art()] ?? null),
  );
  protected readonly mitKalender = computed(() => this.art() === 'datum' && this.kalender());
  private readonly feld = viewChild.required<ElementRef<HTMLInputElement>>('feld');
  private readonly injector = inject(Injector);
  private readonly sprache = inject(SpracheService);
  /** Solange der Kalender lädt oder offen ist. */
  private kalenderOffen = false;
  /** Der Klick, der gerade läuft, hat das Feld erst geöffnet. */
  private klicktHinein = false;

  /** Pflichtfelder bekommen hinter der Beschriftung ein „*“. */
  protected readonly verlangt = computed(() => this.control().hasValidator(pflicht));

  /** Der Fehler erscheint erst, wenn das Feld verlassen oder „Weiter“ gedrückt wurde. */
  protected readonly fehler = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) =>
        control.events.pipe(
          startWith(null),
          map((): Text | null => (control.touched && control.errors?.['meldung']) || null),
        ),
      ),
    ),
  );

  protected readonly beschreibung = computed(() => {
    const art = this.fehler()
      ? 'fehler'
      : this.warnung()
        ? 'warnung'
        : this.hinweis()
          ? 'hinweis'
          : null;
    return art && `${this.id}-${art}`;
  });

  /** Der kleine Kalender wird erst jetzt geladen. */
  protected async oeffneKalender(ereignis: Event): Promise<void> {
    if (this.kalenderOffen) return;
    this.kalenderOffen = true;
    const knopf = ereignis.currentTarget as HTMLElement;
    const control = this.control();
    try {
      const { waehleTag } = await import('./monatskalender');
      const label = this.sprache.t(this.label());
      const datum = await waehleTag(this.injector, knopf, label, control.value, {
        tagHinweis: this.tagHinweis() ?? undefined,
      });
      if (!datum) return;
      control.setValue(datum);
      control.markAsDirty();
      control.markAsTouched();
      // Wie nach dem Tippen: Der Dialog fragt vor dem Schließen nach.
      this.feld().nativeElement.dispatchEvent(new Event('change', { bubbles: true }));
    } finally {
      this.kalenderOffen = false;
    }
  }

  protected beimTippen(ereignis: Event): void {
    const ergaenze = BEIM_TIPPEN[this.art()];
    if (!ergaenze) return;
    const feld = ereignis.target as HTMLInputElement;
    // Beim Löschen käme der Punkt oder das Leerzeichen sofort wieder. Mitten im Text würde der Cursor springen.
    const loescht = (ereignis as InputEvent).inputType?.startsWith('delete');
    if (loescht || feld.selectionStart !== feld.value.length) return;
    const text = ergaenze(feld.value);
    if (text !== feld.value) this.control().setValue(text);
  }

  protected ordne(): void {
    const control = this.control();
    const jahr = this.ergaenzeJahr();
    const text = jahr ? ergaenzeJahr(control.value, jahr, heute()) : control.value;
    const geordnet = ORDNEN[this.art()]?.(text) ?? text;
    if (geordnet !== control.value) control.setValue(geordnet);
  }

  /** Wer in den Betrag geht, will ihn meistens ersetzen. */
  protected markiereBetrag(): void {
    if (this.art() === 'betrag') this.feld().nativeElement.select();
  }

  protected merkeKlick(): void {
    this.klicktHinein = document.activeElement !== this.feld().nativeElement;
  }

  /** Der Browser setzt beim Klicken den Cursor, die Markierung wäre wieder weg. */
  protected nachKlick(): void {
    const { selectionStart, selectionEnd } = this.feld().nativeElement;
    if (this.klicktHinein && selectionStart === selectionEnd) this.markiereBetrag();
    this.klicktHinein = false;
  }
}
