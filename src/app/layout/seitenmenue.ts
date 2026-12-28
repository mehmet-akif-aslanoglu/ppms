import { Component, computed, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import {
  LucideDynamicIcon,
  LucideLogOut,
  LucidePalette,
  LucideSearch,
  LucideX,
} from '@lucide/angular';
import { filter, startWith, switchMap } from 'rxjs';
import { AuthService, MemberService } from '../core/services';
import { TPipe, ZahlPipe } from '../i18n/pipes';
import { SpracheService } from '../i18n/sprache.service';
import { AufgabenStand } from '../shared/aufgaben-stand';
import { Avatar } from '../shared/avatar';
import { DIALOG } from '../shared/dialoge';
import { NachrichtenStand } from '../shared/nachrichten-stand';
import { Sprachumschalter } from '../shared/sprachumschalter';
import { Ungelesen } from '../shared/ungelesen';
import { PASSWORT_AENDERN } from '../zusatz';
import { DarstellungAuswahl } from './darstellung-auswahl';
import { MenueZustand } from './menue-zustand';
import { aktiverMenuepunkt, MENUE } from './menuepunkte';

@Component({
  selector: 'app-seitenmenue',
  imports: [
    RouterLink,
    TPipe,
    ZahlPipe,
    Avatar,
    Sprachumschalter,
    Ungelesen,
    LucideDynamicIcon,
    LucideSearch,
    LucideLogOut,
    LucidePalette,
    LucideX,
  ],
  templateUrl: './seitenmenue.html',
  styleUrl: './seitenmenue.css',
})
export class Seitenmenue {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly members = inject(MemberService);
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  protected readonly menueZustand = inject(MenueZustand);

  /** Jemand hat auf „Mitglied suchen“ geklickt. */
  readonly suchen = output();

  protected readonly darstellung = inject(DarstellungAuswahl);
  protected readonly stand = inject(NachrichtenStand);
  protected readonly aufgaben = inject(AufgabenStand);
  protected readonly menue = computed(() =>
    MENUE.filter((p) => !p.recht || this.auth.sitzung()?.rechte.includes(p.recht)),
  );
  protected readonly passwort = PASSWORT_AENDERN;
  protected readonly aktiv = aktiverMenuepunkt();
  protected readonly sitzung = this.auth.sitzung;
  protected readonly istMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

  /** Nach jedem Seitenwechsel neu geholt, damit neue und gelöschte Mitglieder mitzählen. */
  protected readonly anzahl = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      switchMap(() => this.members.count()),
    ),
  );

  /** Nur mit Backend, der Dialog wird erst jetzt geladen. */
  protected async passwortAendern(): Promise<void> {
    const dialog = await this.passwort!.dialog();
    const menueKnopf = this.menueZustand.schliesse(false);
    this.dialog.open(dialog, {
      ...DIALOG,
      restoreFocus: menueKnopf ?? DIALOG.restoreFocus,
      ariaLabel: this.sprache.t('Passwort ändern'),
    });
  }

  /** Erst die Seite verlassen: Bei ungespeicherten Änderungen kann man dort noch abbrechen. */
  protected async abmelden(): Promise<void> {
    if (!(await this.router.navigateByUrl('/login'))) return;
    this.auth.logout().subscribe({
      // Hat der Server die Sitzung nicht beendet, darf es nicht so aussehen, als wäre man abgemeldet.
      complete: () => {
        if (this.auth.sitzung()) this.router.navigateByUrl('/');
      },
    });
  }
}
