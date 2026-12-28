import { Component, ElementRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DialogRef } from '@angular/cdk/dialog';
import { Router } from '@angular/router';
import { LucideSearch, LucideUserPlus, LucideX } from '@lucide/angular';
import { Observable, map, of, switchMap, tap } from 'rxjs';
import { Member, memberKey, memberName, memberNr } from '../core/models';
import { MemberService } from '../core/services';
import { geburtsdatumWieSvn } from '../core/suche';
import { TPipe } from '../i18n/pipes';
import { Avatar } from '../shared/avatar';

/** Mehr Treffer liefert die Suche nie. */
const HOECHSTENS_TREFFER = 8;

interface Liste {
  /** Zu welcher Eingabe die Liste gehört. */
  text: string;
  titel: 'Mitglieder' | 'Zuletzt geöffnet';
  mitglieder: Member[];
}

/** Mitgliedersuche (Strg+K): tippen, mit den Pfeiltasten wählen, mit Enter öffnen. */
@Component({
  selector: 'app-suche-dialog',
  imports: [TPipe, Avatar, LucideSearch, LucideUserPlus, LucideX],
  templateUrl: './suche-dialog.html',
  styleUrl: './suche-dialog.css',
})
export class SucheDialog {
  private readonly ref = inject(DialogRef);
  private readonly router = inject(Router);
  private readonly members = inject(MemberService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly eingabe = signal('');
  /** Enter kam, bevor die Treffer zur Eingabe da waren. */
  private oeffnetGleich = false;
  /** undefined, bis die erste Antwort da ist. */
  protected readonly liste = toSignal(
    toObservable(this.eingabe).pipe(
      switchMap((text) => this.lade(text)),
      tap((liste) => this.nachAntwort(liste)),
    ),
  );
  protected readonly treffer = computed(() => this.liste()?.mitglieder ?? []);
  /** Nach jeder neuen Suche ist wieder der erste Treffer gewählt. */
  protected readonly gewaehlt = linkedSignal({ source: this.treffer, computation: () => 0 });

  protected readonly vielleichtMehr = computed(
    () => !!this.liste()?.text.trim() && this.treffer().length === HOECHSTENS_TREFFER,
  );

  protected readonly name = memberName;
  protected readonly nr = memberNr;

  /** Ohne Eingabe stehen hier die zuletzt geöffneten Mitglieder, falls es schon welche gibt. */
  private lade(text: string): Observable<Liste> {
    const suche = this.members
      .search(geburtsdatumWieSvn(text))
      .pipe(map((mitglieder): Liste => ({ text, titel: 'Mitglieder', mitglieder })));
    if (text.trim()) return suche;
    return this.members
      .zuletztGeoeffnet()
      .pipe(
        switchMap((mitglieder) =>
          mitglieder.length ? of<Liste>({ text, titel: 'Zuletzt geöffnet', mitglieder }) : suche,
        ),
      );
  }

  protected tippe(text: string): void {
    this.oeffnetGleich = false;
    this.eingabe.set(text);
  }

  /** Nur bei genau einem Treffer ist klar, wer gemeint war. */
  private nachAntwort({ text, mitglieder }: Liste): void {
    if (!this.oeffnetGleich || text !== this.eingabe()) return;
    this.oeffnetGleich = false;
    if (mitglieder.length === 1) this.oeffne(mitglieder[0]);
  }

  protected taste(e: KeyboardEvent): void {
    const anzahl = this.treffer().length;
    if (e.key === 'Enter') {
      // Bis die Antwort da ist, steht noch die vorige Liste da. Enter träfe dann das Falsche.
      if (this.liste()?.text !== this.eingabe()) this.oeffnetGleich = !!this.eingabe().trim();
      else if (anzahl) this.oeffne(this.treffer()[this.gewaehlt()]);
    } else if (anzahl && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const schritt = e.key === 'ArrowDown' ? 1 : -1;
      this.gewaehlt.update((i) => (i + schritt + anzahl) % anzahl);
      this.host.nativeElement
        .querySelector(`#treffer-${this.gewaehlt()}`)
        ?.scrollIntoView({ block: 'nearest' });
    } else {
      return;
    }
    e.preventDefault();
  }

  protected schliesse(): void {
    this.ref.close();
  }

  /** Den gesuchten Namen nicht mitgeben, er darf nicht in die Adresse. */
  protected neuesMitglied(): void {
    this.ref.close();
    this.router.navigate(['/mitglieder/neu']);
  }

  protected oeffne(m: Member): void {
    this.ref.close();
    this.router.navigate(['/mitglieder', memberKey(m)]);
  }
}
