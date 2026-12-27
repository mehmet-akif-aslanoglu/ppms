import { Dialog } from '@angular/cdk/dialog';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { SatzPipe, TPipe } from '../../../src/app/i18n/pipes';
import { SpracheService } from '../../../src/app/i18n/sprache.service';
import { DIALOG, RueckfrageDialog } from '../../../src/app/shared/dialoge';
import { Buchung, Termin, fehlercode, fehlertext } from './buchung';

/**
 * Die Seite hinter den Links aus den E-Mails: /bestaetigen#token und /termin#token.
 * Von selbst wird nur angesehen, weil manche Mailprogramme Links selbst öffnen.
 */
@Component({
  selector: 'app-link',
  imports: [RouterLink, TPipe, SatzPipe],
  templateUrl: './link.html',
  host: { class: 'stapel' },
})
export class Link {
  private readonly buchung = inject(Buchung);
  private readonly dialog = inject(Dialog);
  protected readonly sprache = inject(SpracheService);
  protected readonly fehlertext = fehlertext;

  private readonly route = inject(ActivatedRoute);
  protected readonly bestaetigen: boolean = this.route.snapshot.data['bestaetigen'];

  /** Nur im Speicher. Nach dem Neuladen ist er weg, dann hilft der Link in der E-Mail. */
  protected readonly token = signal('');
  protected readonly termin = signal<Termin | null>(null);
  protected readonly vergeben = signal(false);
  protected readonly fehler = signal<string | null>(null);
  protected readonly sendet = signal(false);

  constructor() {
    const router = inject(Router);
    this.route.fragment.pipe(filter(Boolean), takeUntilDestroyed()).subscribe((token) => {
      this.token.set(token);
      // Aus der Adresszeile und dem Verlauf, damit er nicht liegen bleibt.
      void router.navigate([], { relativeTo: this.route, replaceUrl: true });
      this.lade();
    });
  }

  protected lade(): void {
    this.termin.set(null);
    this.vergeben.set(false);
    this.fehler.set(null);
    this.buchung.ansehen(this.token()).subscribe({
      next: (termin) => this.termin.set(termin),
      error: (e) => this.fehler.set(fehlercode(e)),
    });
  }

  protected bestaetige(): void {
    if (this.sendet()) return;
    this.sendet.set(true);
    this.fehler.set(null);
    this.buchung.bestaetigen(this.token()).subscribe({
      next: (termin) => {
        this.sendet.set(false);
        if (termin) this.termin.set(termin);
        else this.vergeben.set(true);
      },
      error: (e) => this.abgelehnt(e),
    });
  }

  protected frageAbsagen(): void {
    if (this.sendet()) return;
    this.sendet.set(true);
    this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        data: {
          titel: 'Termin wirklich absagen?',
          knopf: 'Ja, absagen',
          abbrechen: 'Termin behalten',
        },
      })
      .closed.subscribe((ja) => (ja ? this.sageAb() : this.sendet.set(false)));
  }

  private sageAb(): void {
    this.fehler.set(null);
    this.buchung.absagen(this.token()).subscribe({
      next: (termin) => {
        this.sendet.set(false);
        this.termin.set(termin);
      },
      error: (e) => this.abgelehnt(e),
    });
  }

  private abgelehnt(e: unknown): void {
    this.sendet.set(false);
    this.fehler.set(fehlercode(e));
  }
}
