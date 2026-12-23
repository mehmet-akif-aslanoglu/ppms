import { Component, ElementRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DialogRef } from '@angular/cdk/dialog';
import { Router } from '@angular/router';
import { LucideSearch } from '@lucide/angular';
import { Observable, map, of, switchMap } from 'rxjs';
import { Member, memberKey, memberName, memberNr } from '../core/models';
import { MemberService } from '../core/services';
import { TPipe } from '../i18n/pipes';
import { Avatar } from '../shared/avatar';

interface Liste {
  titel: 'Mitglieder' | 'Zuletzt geöffnet';
  mitglieder: Member[];
}

/** Mitgliedersuche (Strg+K): tippen, mit den Pfeiltasten wählen, mit Enter öffnen. */
@Component({
  selector: 'app-suche-dialog',
  imports: [TPipe, Avatar, LucideSearch],
  templateUrl: './suche-dialog.html',
  styleUrl: './suche-dialog.css',
})
export class SucheDialog {
  private readonly ref = inject(DialogRef);
  private readonly router = inject(Router);
  private readonly members = inject(MemberService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly eingabe = signal('');
  protected readonly liste = toSignal(
    toObservable(this.eingabe).pipe(switchMap((text) => this.lade(text))),
    { initialValue: { titel: 'Mitglieder', mitglieder: [] } },
  );
  protected readonly treffer = computed(() => this.liste().mitglieder);
  /** Nach jeder neuen Suche ist wieder der erste Treffer gewählt. */
  protected readonly gewaehlt = linkedSignal({ source: this.treffer, computation: () => 0 });

  protected readonly name = memberName;
  protected readonly nr = memberNr;

  /** Ohne Eingabe stehen hier die zuletzt geöffneten Mitglieder, falls es schon welche gibt. */
  private lade(text: string): Observable<Liste> {
    const suche = this.members
      .search(text)
      .pipe(map((mitglieder): Liste => ({ titel: 'Mitglieder', mitglieder })));
    if (text.trim()) return suche;
    return this.members
      .zuletztGeoeffnet()
      .pipe(
        switchMap((mitglieder) =>
          mitglieder.length ? of<Liste>({ titel: 'Zuletzt geöffnet', mitglieder }) : suche,
        ),
      );
  }

  protected taste(e: KeyboardEvent): void {
    const anzahl = this.treffer().length;
    if (!anzahl) return;
    if (e.key === 'Enter') {
      this.oeffne(this.treffer()[this.gewaehlt()]);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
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

  protected oeffne(m: Member): void {
    this.ref.close();
    this.router.navigate(['/mitglieder', memberKey(m)]);
  }
}
