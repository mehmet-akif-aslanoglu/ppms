import {
  Component,
  ElementRef,
  Injectable,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  ActivatedRoute,
  NavigationEnd,
  NavigationSkipped,
  Router,
  RouterLink,
} from '@angular/router';
import {
  LucideArrowDown,
  LucideArrowUp,
  LucideChevronsUpDown,
  LucideUsers,
  LucideX,
} from '@lucide/angular';
import {
  BehaviorSubject,
  EMPTY,
  catchError,
  defaultIfEmpty,
  filter,
  map,
  switchMap,
  tap,
} from 'rxjs';
import { letzteVierJahre } from '../../core/beitraege';
import { IST_DEMO } from '../../core/demo';
import { Member, memberKey, memberName } from '../../core/models';
import { AuthService, MemberService, PRO_SEITE } from '../../core/services';
import { MemberFilter, NEUESTE_NUMMER, Sortierfeld, Sortierung } from '../../core/suche';
import { nurZiffern } from '../../core/svn';
import { formatZahl } from '../../core/zahlen';
import { SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { Blaettern } from '../../shared/blaettern';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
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

const JAHRE = {
  von: String(letzteVierJahre()[0]).slice(2),
  bis: String(letzteVierJahre()[3]).slice(2),
};

/** Mit `feld` lässt sich danach sortieren. Bei der SVN geht das nicht, sie ist am Server verschlüsselt. */
const SPALTEN: { titel: Text; feld?: Sortierfeld; klasse?: string }[] = [
  { titel: 'Mitgliedsnr.', feld: 'nr' },
  { titel: 'Nachname', feld: 'nachname', klasse: 'nachname' },
  { titel: 'Vorname', feld: 'vorname', klasse: 'vorname' },
  { titel: 'Geburtsdatum', feld: 'geburt', klasse: 'geburt' },
  { titel: 'SVN' },
  { titel: 'Wohnort', feld: 'ort', klasse: 'ort' },
  { titel: { satz: 'beitraegeSpanne', werte: JAHRE } },
  { titel: 'Status', feld: 'status' },
];

/** Kennzeichnet Seitenwechsel, die nur die Filter in die Adresse schreiben. */
const VOM_FILTER = 'vom-filter';
/** So schickt die obere Leiste aus der Akte hierher, wenn es im Verlauf nicht zurückgeht. */
const ZURUECK = 'zurueck';

/**
 * Was mit Backend in der Adresse stehen darf: nur die ganze Nummer eines Mitglieds aus der Liste.
 * Namen und SVN dürfen nie hinein, auch nicht, wenn sie jemand ins falsche Feld schreibt.
 */
export function nummerFuerAdresse(eingabe: string, treffer: Member[]): string {
  const ziffern = nurZiffern(eingabe);
  return treffer.map(memberKey).find((key) => nurZiffern(key) === ziffern) ?? '';
}

/** Was die Liste gerade zeigt. */
interface Wahl {
  filter: MemberFilter;
  sortierung: Sortierung;
  seite: number;
}

/**
 * Der letzte Filter mit Sortierung und Seite, nur im Speicher. „Zurück“ braucht beides, mit Backend auch
 * den Filter, denn das steht dort nicht in der Adresse.
 */
@Injectable({ providedIn: 'root' })
export class LetzterFilter {
  wert: Wahl | null = null;

  constructor() {
    const sitzung = inject(AuthService).sitzung;
    // Die nächste Person am selben Gerät darf nicht sehen, wonach gesucht wurde.
    effect(() => {
      if (!sitzung()) this.wert = null;
    });
  }
}

@Component({
  selector: 'app-mitglieder',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Kopfleiste,
    Textfeld,
    Avatar,
    Blaettern,
    Ladefehler,
    Laedt,
    Marken,
    StatusLabel,
    Treffer,
    TPipe,
    SatzPipe,
    ZahlPipe,
    LucideArrowDown,
    LucideArrowUp,
    LucideChevronsUpDown,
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
  private readonly letzter = inject(LetzterFilter);

  protected readonly icon = LucideUsers;
  protected readonly felder = FELDER;
  protected readonly key = memberKey;
  protected readonly name = memberName;
  protected readonly jahre = JAHRE;
  protected readonly spalten = SPALTEN;

  private readonly wahl = new BehaviorSubject<Wahl>(this.zurSeite());

  protected readonly form = inject(NonNullableFormBuilder).group(this.wahl.value.filter);

  /** Das Laden ist gescheitert. Zu sehen ist das nur, solange es noch keine Liste gibt. */
  protected readonly ausfall = signal(false);

  /** Immer zusammen mit Filter und Sortierung: Antwortet der Server nicht, bleibt die alte Liste stehen. */
  protected readonly liste = toSignal(
    this.wahl.pipe(
      switchMap(({ filter, sortierung, seite }) =>
        this.members.list(filter, seite, sortierung).pipe(
          map((liste) => ({ ...liste, filter, sortierung })),
          // Bei einem Ausfall endet das Laden ohne Wert.
          catchError(() => EMPTY),
          defaultIfEmpty(null),
        ),
      ),
      tap((liste) => this.ausfall.set(!liste)),
      filter((liste) => liste !== null),
      tap(({ filter, treffer }) => this.schreibeInAdresse(filter, treffer)),
    ),
  );
  protected readonly seiten = computed(() => Math.ceil((this.liste()?.anzahl ?? 0) / PRO_SEITE));
  private readonly formular = viewChild<ElementRef<HTMLElement>>('formular');
  private readonly anfang = viewChild<ElementRef<HTMLElement>>('anfang');

  /** Die ausgefüllten Felder, zu denen die Liste gehört. */
  protected readonly gesetzt = computed(() =>
    FELDER.filter((f) => this.liste()?.filter[f.name].trim()),
  );

  /** „Alle Mitglieder“ oder „4 Treffer für Nachname „Kırdal““ */
  protected readonly ueberschrift = computed((): Text => {
    const liste = this.liste();
    if (!liste || !this.gesetzt().length) return 'Alle Mitglieder';
    const teile = this.gesetzt().map((f) =>
      this.sprache.satz('filterTeil', {
        feld: this.sprache.t(f.label),
        wert: liste.filter[f.name].trim(),
      }),
    );
    return {
      satz: 'treffer',
      werte: { n: formatZahl(liste.anzahl), filter: teile.join(', ') },
    };
  });

  /** „Sortiert nach Nachname, aufsteigend“ */
  protected readonly sortiertNach = computed((): Text => {
    const { feld, absteigend } = this.liste()?.sortierung ?? NEUESTE_NUMMER;
    const titel = SPALTEN.find((s) => s.feld === feld)!.titel;
    return {
      satz: absteigend ? 'sortiertAb' : 'sortiertAuf',
      werte: { feld: this.sprache.t(titel) },
    };
  });

  constructor() {
    this.wahl.pipe(takeUntilDestroyed()).subscribe((wahl) => (this.letzter.wert = wahl));
    // Ein geänderter Filter beginnt wieder bei Seite 1.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() =>
        this.wahl.next({ ...this.wahl.value, filter: this.form.getRawValue(), seite: 1 }),
      );
    // Umgekehrt: Klick auf „Mitglieder“ im Menü oder „Zurück“ im Browser ändert die Filter.
    this.router.events
      .pipe(
        // Übersprungen wird der Klick im Menü, wenn die Adresse schon stimmt. Mit Backend ist das bei
        // einem Filter nach Namen so, denn der steht nicht in der Adresse.
        filter((e) => e instanceof NavigationEnd || e instanceof NavigationSkipped),
        filter(() => this.router.currentNavigation()?.extras.info !== VOM_FILTER),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        const wahl = this.zurSeite();
        this.form.setValue(wahl.filter, { emitEvent: false });
        this.wahl.next(wahl);
      });
  }

  protected nochmalLaden(): void {
    this.ausfall.set(false);
    this.wahl.next(this.wahl.value);
  }

  protected blaettere(seite: number): void {
    this.wahl.next({ ...this.wahl.value, seite });
    this.anfang()?.nativeElement.scrollIntoView?.();
  }

  /** Dasselbe Feld noch einmal dreht die Reihenfolge um. Bei der Nummer kommt zuerst die neueste. */
  protected sortiere(feld: Sortierfeld, bisher: Sortierung): void {
    const absteigend = feld === bisher.feld ? !bisher.absteigend : feld === 'nr';
    this.wahl.next({ ...this.wahl.value, sortierung: { feld, absteigend }, seite: 1 });
  }

  protected richtung(feld: Sortierfeld, { feld: jetzt, absteigend }: Sortierung) {
    if (feld !== jetzt) return null;
    return absteigend ? 'descending' : 'ascending';
  }

  /** Nicht form.reset(), das würde die Filter aus einem geöffneten Lesezeichen wiederherstellen. */
  protected zuruecksetzen(): void {
    this.form.setValue({ vorname: '', nachname: '', svn: '', nr: '' });
    this.formular()?.nativeElement.querySelector('input')?.focus();
  }

  /**
   * Damit man die Liste neu laden und als Lesezeichen speichern kann. Mit Backend gilt das nur für die
   * Mitgliedsnummer, siehe nummerFuerAdresse().
   */
  private schreibeInAdresse(filter: MemberFilter, treffer: Member[]): void {
    // Wechselt gerade jemand die Seite, würde das den Wechsel abbrechen.
    const wechsel = this.router.currentNavigation();
    const info = wechsel?.extras.info;
    // Nach „Zurück“ über die obere Leiste fehlt der Filter noch in der Adresse. Dieser Wechsel ist dann schon fertig.
    const fertig = info === ZURUECK && wechsel?.id === this.router.lastSuccessfulNavigation()?.id;
    if (wechsel && info !== VOM_FILTER && !fertig) return;
    const werte = Object.entries(IST_DEMO ? filter : { nr: nummerFuerAdresse(filter.nr, treffer) });
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: Object.fromEntries(werte.map(([name, wert]) => [name, wert.trim() || null])),
      replaceUrl: true,
      scroll: 'manual',
      info: VOM_FILTER,
    });
  }

  private zurSeite(): Wahl {
    const wechsel = this.router.currentNavigation();
    if (wechsel?.extras.info === ZURUECK && this.letzter.wert) return this.letzter.wert;
    // „Zurück“ und „Vor“ im Browser stellen Sortierung und Seite und mit Backend auch den Filter wieder her.
    const zurueck = wechsel?.trigger === 'popstate';
    const letzte = zurueck ? this.letzter.wert : null;
    if (!IST_DEMO && letzte) return letzte;
    const adresse = this.route.snapshot.queryParamMap;
    const filter = {
      vorname: adresse.get('vorname') ?? '',
      nachname: adresse.get('nachname') ?? '',
      svn: adresse.get('svn') ?? '',
      nr: adresse.get('nr') ?? '',
    };
    // In der Demo steht nur der Filter in der Adresse.
    const derselbe = FELDER.every((f) => letzte?.filter[f.name].trim() === filter[f.name]);
    return letzte && derselbe
      ? { ...letzte, filter }
      : { filter, sortierung: NEUESTE_NUMMER, seite: 1 };
  }
}
