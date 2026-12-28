import { ComponentType } from '@angular/cdk/portal';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import {
  LucideEllipsis,
  LucideKeyRound,
  LucideLock,
  LucideLockOpen,
  LucidePencil,
  LucidePlus,
} from '@lucide/angular';
import {
  BehaviorSubject,
  Observable,
  catchError,
  defaultIfEmpty,
  filter,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { NeuerZugang, Zugang, ZugangAenderung, memberName } from '../../core/models';
import { ZugangService } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
import { MeldungService } from '../../shared/meldung';
import { StatusLabel } from '../../shared/status-label';
import { NeuesPasswortDialog, PasswortDaten, ZugangDaten, ZugangDialog } from './dialoge';

type Filter = 'Aktiv' | 'Gesperrt' | 'Alle';

/** Wer sich anmelden darf. Nur mit Backend und nur mit dem Recht „zugaenge“. */
@Component({
  selector: 'app-zugaenge',
  imports: [
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    Kopfleiste,
    Avatar,
    Ladefehler,
    Laedt,
    StatusLabel,
    TPipe,
    LucideEllipsis,
    LucideKeyRound,
    LucideLock,
    LucideLockOpen,
    LucidePencil,
    LucidePlus,
  ],
  template: `
    <app-kopfleiste titel="Zugänge" [icon]="icon" />

    <div class="seite">
      <header>
        <h1>{{ 'Zugänge' | t }}</h1>
        <div class="seitenknoepfe">
          <button type="button" class="knopf neu" (click)="anlegen()">
            <svg lucidePlus></svg>
            {{ 'Neuer Zugang' | t }}
          </button>
        </div>
      </header>

      @if (auswahl(); as auswahl) {
        <fieldset class="segment">
          <legend class="nur-vorlesen">{{ 'Welche Zugänge' | t }}</legend>
          @for (a of auswahl; track a.filter) {
            <label>
              <input
                type="radio"
                name="filter"
                [checked]="filter() === a.filter"
                (change)="filter.set(a.filter)"
              />
              <span>{{ a.filter | t }} ({{ a.zugaenge.length }})</span>
            </label>
          }
        </fieldset>

        <section class="karte tabellen-karte">
          @if (gezeigt().length) {
            <table class="tabelle als-karten">
              <thead>
                <tr>
                  <th scope="col">{{ 'Name' | t }}</th>
                  <th scope="col">{{ 'Kontakt' | t }}</th>
                  <th scope="col">{{ 'Rolle' | t }}</th>
                  <th scope="col">{{ 'Status' | t }}</th>
                  <th scope="col">
                    <span class="nur-vorlesen">{{ 'Weitere Aktionen' | t }}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (z of gezeigt(); track z.id) {
                  <tr>
                    <td class="kartentitel">
                      <span class="name">
                        <app-avatar [name]="name(z)" />
                        <span>
                          <strong>{{ name(z) }}</strong>
                          <small>{{ z.benutzername }}</small>
                        </span>
                      </span>
                    </td>
                    <td [attr.data-titel]="'Kontakt' | t">
                      <span class="wert">
                        @if (z.email) {
                          <span>{{ z.email }}</span>
                        }
                        @if (z.telefon) {
                          <span>{{ z.telefon }}</span>
                        }
                        @if (!z.email && !z.telefon) {
                          –
                        }
                      </span>
                    </td>
                    <td [attr.data-titel]="'Rolle' | t">
                      <span class="wert">
                        <span>{{ z.rolle | t }}</span>
                        @if (z.aktiv && !z.imDienstplan) {
                          <small>{{ 'Nicht im Dienstplan' | t }}</small>
                        }
                      </span>
                    </td>
                    <td [attr.data-titel]="'Status' | t">
                      <app-status-label [status]="z.aktiv ? 'Aktiv' : 'Gesperrt'" />
                    </td>
                    <td class="rechts">
                      <button
                        type="button"
                        class="knopf still nur-icon"
                        [cdkMenuTriggerFor]="aktionen"
                        [cdkMenuTriggerData]="{ $implicit: z }"
                        [attr.aria-label]="('Weitere Aktionen' | t) + ': ' + name(z)"
                      >
                        <svg lucideEllipsis></svg>
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="leer">{{ 'Keine Einträge' | t }}</p>
          }
        </section>
      } @else if (zugaenge() === null) {
        <app-ladefehler class="karte" (nochmal)="stand.next()" />
      } @else {
        <app-laedt />
      }
    </div>

    <ng-template #aktionen let-z>
      <div class="menue-liste" cdkMenu>
        <button type="button" cdkMenuItem (cdkMenuItemTriggered)="bearbeiten(z)">
          <svg lucidePencil></svg>
          {{ 'Bearbeiten' | t }}
        </button>
        <button type="button" cdkMenuItem (cdkMenuItemTriggered)="neuesPasswort(z)">
          <svg lucideKeyRound></svg>
          {{ 'Neues Passwort setzen' | t }}
        </button>
        @if (z.aktiv) {
          <button type="button" class="gefahr" cdkMenuItem (cdkMenuItemTriggered)="sperren(z)">
            <svg lucideLock></svg>
            {{ 'Sperren' | t }}
          </button>
        } @else {
          <button type="button" cdkMenuItem (cdkMenuItemTriggered)="entsperren(z)">
            <svg lucideLockOpen></svg>
            {{ 'Entsperren' | t }}
          </button>
        }
      </div>
    </ng-template>
  `,
  styles: `
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .segment {
      justify-self: start;
    }
    .leer {
      padding: 48px 24px;
      text-align: center;
      color: var(--text-2);
    }
    .name {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .wert {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .wert span,
    small {
      display: block;
    }
    small {
      font-size: 14px;
      font-weight: 400;
      color: var(--text-3);
    }
    @media (max-width: 767px) {
      header {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
      }
      .segment {
        justify-self: stretch;
      }
      td.rechts {
        justify-content: flex-end;
      }
      .wert {
        font-size: 14px;
      }
    }
  `,
})
export class Zugaenge {
  private readonly service = inject(ZugangService);
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);

  protected readonly icon = LucideKeyRound;
  protected readonly name = memberName;

  /** Nach jedem Speichern wird neu geladen. */
  protected readonly stand = new BehaviorSubject<void>(undefined);
  /** undefined, solange zum ersten Mal geladen wird, und null, wenn das nicht geklappt hat. */
  protected readonly zugaenge = toSignal(
    this.stand.pipe(
      switchMap(() =>
        this.service.list().pipe(
          // Bei einem Ausfall endet das Laden ohne Wert.
          defaultIfEmpty(null),
          catchError(() => of(null)),
        ),
      ),
    ),
  );

  protected readonly filter = signal<Filter>('Aktiv');
  /** Jede Auswahl mit ihren Zugängen, die Anzahl steht am Schalter. */
  protected readonly auswahl = computed((): { filter: Filter; zugaenge: Zugang[] }[] | null => {
    const alle = this.zugaenge();
    if (!alle) return null;
    return [
      { filter: 'Aktiv', zugaenge: alle.filter((z) => z.aktiv) },
      { filter: 'Gesperrt', zugaenge: alle.filter((z) => !z.aktiv) },
      { filter: 'Alle', zugaenge: alle },
    ];
  });
  protected readonly gezeigt = computed(
    () => this.auswahl()?.find((a) => a.filter === this.filter())?.zugaenge ?? [],
  );

  protected anlegen(): void {
    const data: ZugangDaten = {
      speichern: (neu: NeuerZugang) => this.speichere(this.service.create(neu)),
    };
    this.oeffne(ZugangDialog, 'Neuer Zugang', data);
  }

  protected bearbeiten(zugang: Zugang): void {
    const data: ZugangDaten = {
      zugang,
      // Nur was geändert wurde, sonst überschreibt man, was jemand anderer inzwischen geändert hat.
      speichern: ({ vorname, nachname, benutzername, rolle, email, telefon, imDienstplan }) =>
        this.aendere(zugang, {
          ...(vorname !== zugang.vorname && { vorname }),
          ...(nachname !== zugang.nachname && { nachname }),
          ...(benutzername !== zugang.benutzername && { benutzername }),
          ...(rolle !== zugang.rolle && { rolle }),
          ...(email !== zugang.email && { email }),
          ...(telefon !== zugang.telefon && { telefon }),
          ...(imDienstplan !== zugang.imDienstplan && { imDienstplan }),
        }),
    };
    this.oeffne(ZugangDialog, 'Zugang bearbeiten', data);
  }

  protected neuesPasswort(zugang: Zugang): void {
    const data: PasswortDaten = {
      name: memberName(zugang),
      speichern: (passwort) => this.aendere(zugang, { passwort }, 'Neues Passwort gespeichert'),
    };
    this.oeffne(NeuesPasswortDialog, 'Neues Passwort setzen', data);
  }

  protected sperren(zugang: Zugang): void {
    const frage: Rueckfrage = {
      titel: 'Zugang sperren?',
      text: { satz: 'sperrenFrage', werte: { name: memberName(zugang) } },
      knopf: 'Sperren',
    };
    this.oeffne<boolean>(RueckfrageDialog, frage.titel, frage)
      .closed.pipe(
        filter(Boolean),
        switchMap(() => this.aendere(zugang, { aktiv: false }, 'Zugang gesperrt')),
      )
      .subscribe();
  }

  protected entsperren(zugang: Zugang): void {
    this.aendere(zugang, { aktiv: true }, 'Zugang entsperrt').subscribe();
  }

  private aendere(
    { id }: Zugang,
    aenderung: ZugangAenderung,
    meldung = 'Zugang gespeichert',
  ): Observable<Zugang> {
    return this.speichere(this.service.update(id, aenderung), meldung);
  }

  private speichere(
    anfrage: Observable<Zugang>,
    meldung = 'Zugang gespeichert',
  ): Observable<Zugang> {
    return anfrage.pipe(
      tap(() => {
        this.meldung.zeige(meldung);
        this.stand.next();
      }),
    );
  }

  private oeffne<T>(dialog: ComponentType<unknown>, titel: string, data: unknown) {
    const optionen = { ...DIALOG, data, ariaLabel: this.sprache.t(titel) };
    return this.dialog.open<T>(dialog, optionen);
  }
}
