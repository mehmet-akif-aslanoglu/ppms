import { ComponentType } from '@angular/cdk/portal';
import { Component, inject } from '@angular/core';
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
import { BehaviorSubject, Observable, filter, switchMap, tap } from 'rxjs';
import { NeuerZugang, Zugang, ZugangAenderung, memberName } from '../../core/models';
import { ZugangService } from '../../core/services';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { StatusLabel } from '../../shared/status-label';
import { NeuesPasswortDialog, PasswortDaten, ZugangDaten, ZugangDialog } from './dialoge';

/** Wer sich anmelden darf. Nur mit Backend und nur mit dem Recht „zugaenge“. */
@Component({
  selector: 'app-zugaenge',
  imports: [
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    Kopfleiste,
    Avatar,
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

      @if (zugaenge(); as alle) {
        <section class="karte tabellen-karte">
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
              @for (z of alle; track z.id) {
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
                  <td [attr.data-titel]="'Rolle' | t">{{ z.rolle | t }}</td>
                  <td [attr.data-titel]="'Status' | t">
                    <app-status-label [status]="z.aktiv ? 'Aktiv' : 'Gesperrt'" />
                  </td>
                  <td class="rechts">
                    <button
                      type="button"
                      class="knopf still nur-icon"
                      [cdkMenuTriggerFor]="aktionen"
                      [cdkMenuTriggerData]="{ $implicit: z }"
                      [attr.aria-label]="'Weitere Aktionen' | t"
                    >
                      <svg lucideEllipsis></svg>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </section>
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
  private readonly stand = new BehaviorSubject<void>(undefined);
  protected readonly zugaenge = toSignal(this.stand.pipe(switchMap(() => this.service.list())));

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
      speichern: ({ vorname, nachname, rolle, email, telefon }) =>
        this.aendere(zugang, {
          ...(vorname !== zugang.vorname && { vorname }),
          ...(nachname !== zugang.nachname && { nachname }),
          ...(rolle !== zugang.rolle && { rolle }),
          ...(email !== zugang.email && { email }),
          ...(telefon !== zugang.telefon && { telefon }),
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
