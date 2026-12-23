import { Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { LucideUserPlus, LucideUsers, LucideX } from '@lucide/angular';
import { filter, map, startWith, switchMap } from 'rxjs';
import { letzteVierJahre } from '../../core/beitraege';
import { memberKey, memberName } from '../../core/models';
import { MemberService } from '../../core/services';
import { MemberFilter } from '../../core/suche';
import { formatZahl } from '../../core/zahlen';
import { SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { Marken } from '../../shared/marken';
import { StatusLabel } from '../../shared/status-label';
import { Textfeld } from '../../shared/textfeld';
import { Treffer } from '../../shared/treffer';

const FELDER = [
  { name: 'vorname', label: 'Vorname', art: 'text', platzhalter: '' },
  { name: 'nachname', label: 'Nachname', art: 'text', platzhalter: '' },
  { name: 'svn', label: 'SVN', art: 'svn', platzhalter: '' },
  { name: 'nr', label: 'Mitgliedsnr.', art: 'text', platzhalter: 'JJJJ 000000' },
] as const;

/** Kennzeichnet Seitenwechsel, die nur die Filter in die Adresse schreiben. */
const VOM_FILTER = 'vom-filter';

@Component({
  selector: 'app-mitglieder',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Kopfleiste,
    Textfeld,
    Avatar,
    Marken,
    StatusLabel,
    Treffer,
    TPipe,
    SatzPipe,
    ZahlPipe,
    LucideUserPlus,
    LucideX,
  ],
  templateUrl: './mitglieder.html',
  styleUrl: './mitglieder.css',
})
export class Mitglieder {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly sprache = inject(SpracheService);
  private readonly members = inject(MemberService);

  protected readonly icon = LucideUsers;
  protected readonly felder = FELDER;
  protected readonly key = memberKey;
  protected readonly name = memberName;
  protected readonly jahre = {
    von: String(letzteVierJahre()[0]).slice(2),
    bis: String(letzteVierJahre()[3]).slice(2),
  };

  protected readonly form = inject(NonNullableFormBuilder).group(this.filterAusAdresse());

  private readonly aenderung = this.form.valueChanges.pipe(
    startWith(null),
    map(() => this.form.getRawValue()),
  );
  protected readonly filter = toSignal(this.aenderung, { requireSync: true });
  protected readonly liste = toSignal(
    this.aenderung.pipe(switchMap((werte) => this.members.list(werte))),
  );

  /** „Alle Mitglieder“ oder „4 Treffer für Nachname „Kırdal““ */
  protected readonly ueberschrift = computed((): Text => {
    const gesetzt = FELDER.filter((f) => this.filter()[f.name].trim());
    if (!gesetzt.length) return 'Alle Mitglieder';
    const teile = gesetzt.map((f) =>
      this.sprache.satz('filterTeil', {
        feld: this.sprache.t(f.label),
        wert: this.filter()[f.name].trim(),
      }),
    );
    return {
      satz: 'treffer',
      werte: { n: formatZahl(this.liste()?.treffer.length ?? 0), filter: teile.join(', ') },
    };
  });

  constructor() {
    // Eingaben landen in der Adresse, damit man die Liste neu laden und als Lesezeichen speichern kann.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const werte = Object.entries(this.form.getRawValue());
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: Object.fromEntries(werte.map(([name, wert]) => [name, wert.trim() || null])),
        replaceUrl: true,
        scroll: 'manual',
        info: VOM_FILTER,
      });
    });
    // Umgekehrt: Klick auf „Mitglieder“ im Menü oder „Zurück“ im Browser ändert die Filter.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        filter(() => this.router.currentNavigation()?.extras.info !== VOM_FILTER),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.form.setValue(this.filterAusAdresse()));
  }

  /** Nicht form.reset(), das würde die Filter aus einem geöffneten Lesezeichen wiederherstellen. */
  protected zuruecksetzen(): void {
    this.form.setValue({ vorname: '', nachname: '', svn: '', nr: '' });
  }

  private filterAusAdresse(): MemberFilter {
    const adresse = this.route.snapshot.queryParamMap;
    return {
      vorname: adresse.get('vorname') ?? '',
      nachname: adresse.get('nachname') ?? '',
      svn: adresse.get('svn') ?? '',
      nr: adresse.get('nr') ?? '',
    };
  }
}
