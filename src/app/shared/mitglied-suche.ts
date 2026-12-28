import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { _IdGenerator } from '@angular/cdk/a11y';
import { Observable, catchError, defaultIfEmpty, map, of, switchMap, tap } from 'rxjs';
import { Member, memberName, memberNr } from '../core/models';
import { MemberService } from '../core/services';
import { TPipe } from '../i18n/pipes';
import { Text } from '../i18n/sprache.service';
import { Textfeld } from './textfeld';

/** Mehr Treffer liefert die Suche nie. */
const HOECHSTENS_TREFFER = 8;

interface Antwort {
  /** Zu welcher Eingabe die Treffer gehören. */
  text: string;
  mitglieder: Member[];
}

/**
 * Ein Namensfeld mit den passenden Mitgliedern darunter. Mit Pfeil ab und auf markiert man eines,
 * Enter wählt es. Am Anfang ist nichts markiert: Sonst wählt man leicht jemand Falschen, wenn die
 * Person gar kein Mitglied ist.
 */
@Component({
  selector: 'app-mitglied-suche',
  imports: [Textfeld, TPipe],
  host: { '(keydown)': 'taste($event)', '(input)': 'offen.set(true)' },
  template: `
    <app-textfeld
      [label]="label()"
      [platzhalter]="platzhalter()"
      [hoechstens]="hoechstens()"
      [control]="control()"
      [kombi]="{ liste: id, aktiv: markiert() < 0 ? null : id + '-' + markiert(), offen: zeigt() }"
    />
    @if (zeigt()) {
      <!-- Ohne preventDefault ginge der Fokus beim Klick aus dem Feld. -->
      <ul
        role="listbox"
        [id]="id"
        [attr.aria-label]="'Mitglieder' | t"
        (mousedown)="$event.preventDefault()"
      >
        @for (m of treffer(); track m.year + '-' + m.num; let i = $index) {
          <li
            role="option"
            [id]="id + '-' + i"
            [class.markiert]="i === markiert()"
            [attr.aria-selected]="i === markiert()"
            (click)="waehle(m)"
          >
            <strong>{{ name(m) }}</strong>
            <span class="klein">{{ nr(m) }}</span>
          </li>
        }
      </ul>
      @if (mehr()) {
        <p class="klein">{{ 'Weitertippen, um mehr zu finden' | t }}</p>
      }
    } @else if (hinweis() && !niemand()) {
      <p class="klein">{{ hinweis()! | t }}</p>
    }
    <div role="status">
      @if (niemand()) {
        <p class="klein">{{ hinweisNiemand()! | t }}</p>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    ul,
    p {
      margin-top: 8px;
    }
    ul {
      padding: 4px;
      border: 1px solid var(--line);
      border-radius: var(--radius-feld);
    }
    li {
      display: flex;
      align-items: center;
      align-content: center;
      justify-content: space-between;
      /* Neben einem langen Namen ist am Handy kein Platz, dann steht die Nummer darunter. */
      flex-wrap: wrap;
      gap: 0 12px;
      min-height: 44px;
      padding: 0 12px;
      border-radius: var(--radius-innen);
      cursor: pointer;
    }
    strong {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    li span {
      flex: none;
    }
    @media (hover: hover) {
      li:hover {
        background: var(--raised);
      }
    }
    li.markiert {
      background: var(--accent-soft);
      box-shadow: inset 0 0 0 2px var(--accent);
    }
  `,
})
export class MitgliedSuche {
  private readonly members = inject(MemberService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly platzhalter = input('');
  readonly hoechstens = input<number>();
  /** So viele Treffer stehen höchstens da. */
  readonly anzahl = input(HOECHSTENS_TREFFER);
  /** Steht unter dem Feld, solange keine Treffer da sind. */
  readonly hinweis = input<Text | null>(null);
  /** Steht dort, wenn die Suche niemanden gefunden hat. */
  readonly hinweisNiemand = input<Text | null>(null);
  readonly gewaehlt = output<Member>();

  protected readonly id = inject(_IdGenerator).getId('mitglieder-');
  protected readonly name = memberName;
  protected readonly nr = memberNr;

  /** Esc oder eine Wahl schließt die Liste, der nächste Buchstabe öffnet sie wieder. */
  protected readonly offen = signal(false);
  private readonly text = signal('');
  /** Die alten Treffer bleiben stehen, bis die neuen da sind. null nach einem Ausfall. */
  private readonly antwort = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) => control.valueChanges),
      tap((text) => this.text.set(text)),
      switchMap((text) => this.suche(text)),
    ),
    { initialValue: null },
  );
  private readonly aktuell = computed(() => this.antwort()?.text === this.text());

  protected readonly treffer = computed(
    () => this.antwort()?.mitglieder.slice(0, this.anzahl()) ?? [],
  );
  protected readonly zeigt = computed(() => this.offen() && this.treffer().length > 0);
  protected readonly mehr = computed(() => {
    const gefunden = this.antwort()?.mitglieder.length ?? 0;
    return gefunden > this.anzahl() || gefunden === HOECHSTENS_TREFFER;
  });
  protected readonly niemand = computed(
    () => !!this.hinweisNiemand() && this.aktuell() && !this.treffer().length,
  );
  /** -1, solange nichts markiert ist, auch nach jeder neuen Eingabe und jeder Antwort. */
  protected readonly markiert = linkedSignal({
    source: () => [this.text(), this.antwort(), this.offen()],
    computation: () => -1,
  });

  private suche(text: string): Observable<Antwort | null> {
    if (text.trim().length < 2) return of(null);
    return this.members.search(text).pipe(
      map((mitglieder) => ({ text, mitglieder })),
      // Ein fehlgeschlagener Aufruf endet ohne Wert.
      defaultIfEmpty(null),
      catchError(() => of(null)),
    );
  }

  protected taste(e: KeyboardEvent): void {
    // Strg+Enter speichert den Dialog.
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') {
      if (!this.control().value.trim()) return;
      // Schickt das Formular nie ab, auch nicht ohne Treffer oder während die Suche noch läuft.
      e.preventDefault();
      const mitglied = this.treffer()[this.markiert()];
      if (mitglied && this.zeigt() && this.aktuell()) this.waehle(mitglied);
      return;
    }
    if (!this.zeigt()) return;
    if (e.key === 'Escape') {
      // Der Dialog darunter bleibt offen.
      e.stopPropagation();
      this.offen.set(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const letzter = this.treffer().length - 1;
      this.markiert.update((i) =>
        e.key === 'ArrowDown' ? (i < letzter ? i + 1 : 0) : i > 0 ? i - 1 : letzter,
      );
      this.host
        .querySelector(`#${this.id}-${this.markiert()}`)
        ?.scrollIntoView({ block: 'nearest' });
    } else {
      return;
    }
    e.preventDefault();
  }

  protected waehle(m: Member): void {
    this.offen.set(false);
    this.gewaehlt.emit(m);
  }
}
