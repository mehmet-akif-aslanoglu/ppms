import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { hasModifierKey } from '@angular/cdk/keycodes';
import { LucideX } from '@lucide/angular';
import { TPipe } from '../i18n/pipes';
import { SpracheService, Text } from '../i18n/sprache.service';
import { MeldungService } from './meldung';

/** Gemeinsame Einstellungen für alle Dialoge. Das CDK hält den Fokus im Dialog und gibt ihn danach zurück. */
export const DIALOG = {
  panelClass: 'dialog-fenster',
  backdropClass: 'dialog-hintergrund',
  autoFocus: '.eingabe, [data-fokus]',
  /** Aus einem Menü geöffnet, geht der Fokus zu dessen Knopf zurück, den Eintrag gibt es dann nicht mehr. */
  get restoreFocus(): HTMLElement | boolean {
    return document.querySelector<HTMLElement>('.cdk-menu-trigger[aria-expanded="true"]') ?? true;
  },
};

/**
 * Rahmen mit Titel, Schließen-Knopf, Inhalt und Knopfleiste. Ein Knopf mit `zusatzknopf` steht dort in der Mitte.
 * Mit `knopf=""` gibt es nichts zu speichern, nur „Schließen“.
 * Hat jemand etwas eingegeben, fragen X, Esc und ein Klick daneben zuerst nach.
 */
@Component({
  selector: 'app-dialog-rahmen',
  imports: [TPipe, LucideX],
  template: `
    <header>
      <h2>{{ titel() | t }}</h2>
      <button
        type="button"
        class="knopf still nur-icon"
        [attr.aria-label]="'Schließen' | t"
        (click)="schliesse()"
      >
        <svg lucideX></svg>
      </button>
    </header>
    <form
      (submit)="sende($event)"
      (keydown.control.enter)="sendeMitTasten($event)"
      (keydown.meta.enter)="sendeMitTasten($event)"
      (input)="merke($event)"
      (change)="merke($event)"
      novalidate
    >
      <div class="inhalt"><ng-content /></div>
      <footer>
        <button
          type="button"
          class="knopf still"
          [attr.data-fokus]="fokusLinks() ? '' : null"
          (click)="abbrechen.emit(); ref.close()"
        >
          {{ (knopf() ? abbrechenText() : 'Schließen') | t }}
        </button>
        <ng-content select="[zusatzknopf]" />
        @if (knopf()) {
          <!-- Nicht „disabled“, sonst ginge der Fokus verloren. -->
          <button
            #hauptknopf
            type="submit"
            class="knopf"
            [class.primaer]="!gefahr()"
            [class.gefahr]="gefahr()"
            [attr.data-fokus]="fokusLinks() ? null : ''"
            [attr.aria-disabled]="speichert() ? true : null"
            [style.min-width.px]="breite()"
          >
            {{ (breite() ? 'Wird gespeichert …' : knopf()) | t }}
          </button>
        }
      </footer>
    </form>
    <!-- Alles außerhalb eines offenen Dialogs ist für Vorleseprogramme versteckt, auch die Meldung. -->
    <p class="nur-vorlesen" role="status">
      @if (meldung(); as m) {
        {{ m.text | t }}
      }
    </p>
  `,
  styles: `
    :host,
    form {
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    :host {
      max-height: calc(100dvh - 32px);
      border-radius: var(--radius-karte);
      background: var(--card);
      box-shadow: var(--schatten-hoch);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 16px 8px 24px;
    }
    .inhalt {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
      padding: 8px 24px 20px;
      overflow-y: auto;
    }
    footer {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 8px;
      padding: 16px 24px 20px;
      border-top: 1px solid var(--line);
    }
    @media (max-width: 767px) {
      header {
        padding-left: 16px;
      }
      .inhalt,
      footer {
        padding-inline: 16px;
      }
      /* Drei Knöpfe passen nicht nebeneinander. */
      footer:has(> :nth-child(3)) {
        flex-direction: column;
      }
    }
  `,
})
export class DialogRahmen {
  protected readonly ref = inject(DialogRef);
  protected readonly meldung = inject(MeldungService).meldung;
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly hauptknopf = viewChild<ElementRef<HTMLElement>>('hauptknopf');

  readonly titel = input.required<string>();
  readonly knopf = input('Speichern');
  readonly gefahr = input(false);
  /** Wo „Abbrechen“ missverständlich wäre, z. B. beim Absagen eines Termins. */
  readonly abbrechenText = input('Abbrechen');
  readonly speichern = output();
  /** Nur der Knopf unten, nicht das X, Esc oder ein Klick daneben. */
  readonly abbrechen = output();
  /** Auf false, wenn beim Schließen nichts verloren geht. */
  readonly fragtVorVerwerfen = input(true);
  /** Für Rückfragen: Ein schnelles Enter soll nichts auslösen. */
  readonly fokusAufAbbrechen = input(false);
  /** Solange gespeichert wird, siehe `laeuft` in speicherer.ts. */
  readonly speichert = input(false);

  protected readonly fokusLinks = computed(
    () => !this.knopf() || this.gefahr() || this.fokusAufAbbrechen(),
  );
  /** So breit war der Knopf, bevor dort „Wird gespeichert …“ steht. Sonst null. */
  protected readonly breite = signal<number | null>(null);
  /** Worin zuletzt etwas eingegeben wurde. */
  private zuletzt: HTMLElement | null = null;
  /** Dann ginge beim Schließen etwas verloren. */
  private readonly eingegeben = signal(false);
  private fragt = false;

  constructor() {
    // Nach einer Eingabe und beim Speichern schließt das CDK bei Esc und einem Klick daneben nicht
    // mehr von selbst.
    effect(() => (this.ref.disableClose = this.speichert() || this.eingegeben()));
    this.ref.backdropClick.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.ref.disableClose) this.schliesse();
    });
    this.ref.keydownEvents.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e.key !== 'Escape' || hasModifierKey(e) || !this.ref.disableClose) return;
      e.preventDefault();
      this.schliesse();
    });

    // Geht es schnell, bleibt der Knopf, wie er ist.
    effect((aufraeumen) => {
      if (!this.speichert()) return this.breite.set(null);
      const uhr = setTimeout(
        () => this.breite.set(this.hauptknopf()?.nativeElement.offsetWidth || null),
        400,
      );
      aufraeumen(() => clearTimeout(uhr));
    });
  }

  protected merke(e: Event): void {
    if (!this.fragtVorVerwerfen()) return;
    this.zuletzt = e.target as HTMLElement;
    this.eingegeben.set(true);
  }

  protected sende(e: Event): void {
    e.preventDefault();
    if (this.speichert()) return;
    // Vor dem Speichern angemeldet: Schließt der Dialog dabei, entfällt es von selbst.
    afterNextRender(() => this.zeigeFehler(), { injector: this.injector });
    this.speichern.emit();
  }

  /** Mit Strg+Enter auch aus einem mehrzeiligen Feld, aber nie bei einer Rückfrage. */
  protected sendeMitTasten(e: Event): void {
    if (this.knopf() && !this.fokusAufAbbrechen()) this.sende(e);
  }

  /** Springt zum ersten Feld mit einem Fehler, er kann außerhalb des Sichtbaren liegen. */
  private zeigeFehler(): void {
    const feld = this.host.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!feld) return;
    feld.focus();
    // Eine Gruppe von Auswahlknöpfen bekommt selbst keinen Fokus.
    if (document.activeElement !== feld) {
      feld.querySelector<HTMLElement>('input, select, button')?.focus();
    }
    feld.scrollIntoView({ block: 'center' });
  }

  /** Das X, Esc und ein Klick daneben. Solange gespeichert wird, tun sie nichts. */
  protected schliesse(): void {
    if (this.speichert() || this.fragt) return;
    if (!this.eingegeben()) return this.ref.close();
    this.fragt = true;
    const frage: Rueckfrage = {
      titel: 'Eingaben verwerfen?',
      text: 'Was du eingegeben hast, ist noch nicht gespeichert.',
      knopf: 'Verwerfen',
      abbrechen: 'Weiter bearbeiten',
    };
    const rueckfrage = this.dialog.open<boolean>(RueckfrageDialog, {
      ...DIALOG,
      data: frage,
      ariaLabel: this.sprache.t(frage.titel),
      // Ein Suchfeld kann nach der Wahl schon weg sein, dann bleibt der Fokus wenigstens im Dialog.
      restoreFocus: this.zuletzt?.isConnected
        ? this.zuletzt
        : (this.host.closest<HTMLElement>('cdk-dialog-container') ?? true),
    });
    // Schließt der Dialog inzwischen von selbst, gibt es nichts mehr zu fragen.
    const mitDialog = this.ref.closed.subscribe(() => rueckfrage.close());
    rueckfrage.closed.subscribe((ja) => {
      mitDialog.unsubscribe();
      this.fragt = false;
      if (ja) this.ref.close();
    });
  }
}

export interface Rueckfrage {
  titel: string;
  text?: Text;
  knopf: string;
  /** Statt „Abbrechen“. */
  abbrechen?: string;
  /** Ob der Knopf rot ist. Ohne Angabe ja. */
  gefahr?: boolean;
}

/** Rückfrage, z. B. vor dem Löschen. Schließt mit true, wenn bestätigt wurde. */
@Component({
  selector: 'app-rueckfrage-dialog',
  imports: [DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen
      [titel]="frage.titel"
      [knopf]="frage.knopf"
      [gefahr]="frage.gefahr ?? true"
      [fokusAufAbbrechen]="true"
      [abbrechenText]="frage.abbrechen ?? 'Abbrechen'"
      (speichern)="ref.close(true)"
    >
      @if (frage.text; as text) {
        <p>{{ text | t }}</p>
      }
    </app-dialog-rahmen>
  `,
})
export class RueckfrageDialog {
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly frage = inject<Rueckfrage>(DIALOG_DATA);
}
