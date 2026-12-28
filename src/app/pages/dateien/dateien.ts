import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { Dialog } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ComponentType } from '@angular/cdk/portal';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LucideEllipsis,
  LucideFolder,
  LucidePlus,
  LucideTrash2,
  LucideUpload,
  LucideX,
} from '@lucide/angular';
import {
  Observable,
  Subject,
  catchError,
  combineLatest,
  defaultIfEmpty,
  finalize,
  map,
  of,
  scan,
  startWith,
  switchMap,
} from 'rxjs';
import {
  ERLAUBTE_ENDUNGEN,
  formatGroesse,
  istAnsehbar,
  teileName,
  wegZu,
} from '../../core/dateien';
import { Datei, Ordner } from '../../core/models';
import { AuthService, DateienService } from '../../core/services';
import { einfach } from '../../core/suche';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
import { MeldungService } from '../../shared/meldung';
import { zeilenFokus } from '../aufgaben/zeilen-fokus';
import {
  NameDialog,
  NameDialogDaten,
  PapierkorbDialog,
  VerschiebenDaten,
  VerschiebenDialog,
} from './dialoge';
import { DateiSymbol } from './datei-symbol';
import { Hochladen } from './hochladen';

interface Dateistand {
  id: string;
  suche: string;
  /** null, wenn es sich nicht laden ließ. */
  liste: Datei[] | null;
}

/** Bei einem Ausfall bleibt stehen, was zum selben Ordner und zur selben Suche schon da war. */
const behalte = (bisher: Dateistand | undefined, neu: Dateistand): Dateistand =>
  !neu.liste && bisher?.liste && bisher.id === neu.id && bisher.suche === neu.suche ? bisher : neu;

const gleich = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** Allgemeine Dateien in Ordnern: Formulare, Vorlagen und Anleitungen. */
@Component({
  selector: 'app-dateien',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    Kopfleiste,
    TPipe,
    SatzPipe,
    DateiSymbol,
    Ladefehler,
    Laedt,
    LucideEllipsis,
    LucideFolder,
    LucidePlus,
    LucideTrash2,
    LucideUpload,
    LucideX,
  ],
  templateUrl: './dateien.html',
  styleUrl: './dateien.css',
  host: {
    '(dragover)': 'darueber($event)',
    '(dragleave)': 'verlassen($event)',
    '(drop)': 'losgelassen($event)',
    '(document:dragover)': 'fangeAb($event)',
    '(document:drop)': 'fangeAb($event)',
  },
})
export class Dateien {
  private readonly dateienDienst = inject(DateienService);
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);
  private readonly sitzung = inject(AuthService).sitzung;
  protected readonly upload = inject(Hochladen);

  /** Aus der Adresse, ganz oben fehlt sie. */
  readonly ordnerId = input<string>();
  protected readonly id = computed(() => this.ordnerId() ?? '');

  protected readonly icon = LucideFolder;
  protected readonly endungen = ERLAUBTE_ENDUNGEN;
  protected readonly groesse = formatGroesse;
  protected readonly istAnsehbar = istAnsehbar;
  protected readonly suche = new FormControl('', { nonNullable: true });
  private readonly gesucht = toSignal(this.suche.valueChanges.pipe(map((text) => text.trim())), {
    initialValue: '',
  });
  protected readonly sucht = computed(() => !!this.gesucht());
  protected ziehtDarueber = false;

  /** Nach jeder Änderung wird neu geladen. */
  protected readonly neu = new Subject<void>();
  private readonly aenderungen = combineLatest([
    this.neu.pipe(startWith(undefined)),
    toObservable(this.upload.angekommen),
  ]);

  /** undefined, solange geladen wird, null, wenn es sich noch nie laden ließ. */
  private readonly ordnerStand = toSignal(
    combineLatest([toObservable(this.id), this.aenderungen]).pipe(
      switchMap(([id]) =>
        this.dateienDienst.ordner().pipe(
          map((liste) => ({ id, liste })),
          // Ein fehlgeschlagener Aufruf endet ohne Wert.
          defaultIfEmpty(null),
          catchError(() => of(null)),
        ),
      ),
      scan((bisher: { id: string; liste: Ordner[] } | null, neu) => neu ?? bisher, null),
    ),
  );
  private readonly dateiStand = toSignal(
    combineLatest([toObservable(this.id), toObservable(this.gesucht), this.aenderungen]).pipe(
      switchMap(([id, suche]) =>
        this.dateienDienst.dateien(id, suche).pipe(
          defaultIfEmpty(null),
          catchError(() => of(null)),
          map((liste): Dateistand => ({ id, suche, liste })),
        ),
      ),
      scan(behalte, undefined),
    ),
  );

  private readonly alleOrdner = computed(() => this.ordnerStand()?.liste ?? []);
  protected readonly weg = computed(() => wegZu(this.alleOrdner(), this.id()));
  /** Der offene Ordner. Beim Suchen und ganz oben keiner. */
  protected readonly offener = computed(() => (this.sucht() ? undefined : this.weg().at(-1)));
  /** Beim Suchen die Treffer aus allen Ordnern. */
  protected readonly unterordner = computed(() => {
    const gesucht = einfach(this.gesucht());
    return this.alleOrdner().filter((o) =>
      gesucht ? einfach(o.name).includes(gesucht) : o.oberordnerId === this.id(),
    );
  });
  /** undefined, solange geladen wird, null, wenn das nicht ging. */
  protected readonly dateien = computed(() => {
    const stand = this.dateiStand();
    const passt =
      stand &&
      // Beim Weitertippen bleiben die letzten Treffer stehen, bis die neuen da sind.
      (this.sucht() ? !!stand.suche : !stand.suche && stand.id === this.id());
    return passt ? stand.liste : undefined;
  });
  protected readonly fehlt = computed(() => this.ordnerStand() === null || this.dateien() === null);
  /** Erst mit den Ordnern. Sonst sähe es aus, als gäbe es keine. */
  protected readonly liste = computed(() =>
    this.ordnerStand() ? (this.dateien() ?? undefined) : undefined,
  );
  protected readonly anzahl = computed(
    () => this.unterordner().length + (this.liste()?.length ?? 0),
  );

  /** Ordner und Dateien, wie sie untereinander stehen. */
  private readonly zeilen = computed(() => [
    ...this.unterordner().map((o) => `ordner ${o.id}`),
    ...(this.liste() ?? []).map((d) => `datei ${d.id}`),
  ]);
  private readonly merkeZeile = zeilenFokus(this.zeilen, '.liste .name');

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.suche.setValue(''));
    });
    // Gibt es den Ordner nicht, geht es ganz nach oben.
    effect(() => {
      const stand = this.ordnerStand();
      if (!stand || !stand.id || stand.id !== this.id()) return;
      if (!stand.liste.some((o) => o.id === stand.id)) {
        this.router.navigate(['/dateien'], { replaceUrl: true });
      }
    });
  }

  protected readonly darfOrdnerLoeschen = computed(
    () => this.sitzung()?.rechte.includes('fremdes_loeschen') ?? false,
  );

  protected darfLoeschen(datei: Datei): boolean {
    return this.darfOrdnerLoeschen() || datei.hochgeladenVonId === this.sitzung()?.id;
  }

  protected adresse(datei: Datei): string | null {
    return this.dateienDienst.dateiAdresse(datei.id);
  }

  protected ordnerName(id: string): string {
    return this.alleOrdner().find((o) => o.id === id)?.name ?? this.sprache.t('Dateien');
  }

  /** Auch wenn man schon in dem Ordner ist, soll man ihn danach sehen. */
  protected beendeSuche(): void {
    this.suche.setValue('');
  }

  // ---------- Hochladen ----------

  protected gewaehlt(feld: HTMLInputElement): void {
    this.upload.starte(this.id(), Array.from(feld.files ?? []));
    feld.value = ''; // Damit dieselbe Datei noch einmal gewählt werden kann.
  }

  protected darueber(ereignis: DragEvent): void {
    if (!ereignis.dataTransfer?.types.includes('Files')) return;
    ereignis.preventDefault(); // Erst damit lässt sich hier loslassen.
    this.ziehtDarueber = true;
  }

  /** Neben der Seite losgelassen, würde der Browser die Datei öffnen und das Programm verlassen. */
  protected fangeAb(ereignis: DragEvent): void {
    if (ereignis.defaultPrevented || !ereignis.dataTransfer?.types.includes('Files')) return;
    ereignis.preventDefault();
    ereignis.dataTransfer.dropEffect = 'none';
  }

  protected verlassen(ereignis: DragEvent): void {
    const seite = ereignis.currentTarget as HTMLElement;
    // Beim Wechsel zwischen Teilen der Seite ist man noch darauf.
    if (!seite.contains(ereignis.relatedTarget as Node | null)) this.ziehtDarueber = false;
  }

  protected losgelassen(ereignis: DragEvent): void {
    this.ziehtDarueber = false;
    const dateien = Array.from(ereignis.dataTransfer?.files ?? []);
    if (!dateien.length) return;
    ereignis.preventDefault(); // Sonst öffnet der Browser die Datei.
    this.upload.starte(this.id(), dateien);
  }

  // ---------- Anlegen, Umbenennen, Verschieben, Löschen ----------

  protected neuerOrdner(): void {
    const oberordnerId = this.id();
    this.benenne(
      {
        titel: 'Neuer Ordner',
        label: 'Name des Ordners',
        name: '',
        hoechstens: 100,
        vergeben: (name) => this.gibtOrdner(name, oberordnerId),
        speichere: (name) => this.dateienDienst.ordnerAnlegen({ name, oberordnerId }),
      },
      'Ordner angelegt',
    );
  }

  protected ordnerUmbenennen({ id, name, oberordnerId }: Ordner): void {
    this.benenne(
      {
        titel: 'Umbenennen',
        label: 'Name des Ordners',
        name,
        hoechstens: 100,
        vergeben: (neu) => this.gibtOrdner(neu, oberordnerId, id),
        speichere: (neu) => this.dateienDienst.ordnerAendern(id, { name: neu, oberordnerId }),
      },
      'Umbenannt',
    );
  }

  protected dateiUmbenennen({ id, name, ordnerId }: Datei): void {
    const [stamm, endung] = teileName(name);
    this.benenne(
      {
        titel: 'Umbenennen',
        label: 'Name der Datei',
        name: stamm,
        hoechstens: 200 - endung.length,
        vergeben: (neu) =>
          !!this.dateien()?.some(
            (d) => d.id !== id && d.ordnerId === ordnerId && gleich(d.name, neu + endung),
          ),
        speichere: (neu) => this.dateienDienst.aendern(id, { name: neu + endung, ordnerId }),
      },
      'Umbenannt',
    );
  }

  private gibtOrdner(name: string, oberordnerId: string, ausser = ''): boolean {
    return this.alleOrdner().some(
      (o) => o.id !== ausser && o.oberordnerId === oberordnerId && gleich(o.name, name),
    );
  }

  protected ordnerVerschieben({ id, name, oberordnerId }: Ordner): void {
    this.verschiebe(`ordner ${id}`, {
      name,
      ordner: this.alleOrdner(),
      liegtIn: oberordnerId,
      ordnerId: id,
      speichere: (ziel) => this.dateienDienst.ordnerAendern(id, { name, oberordnerId: ziel }),
    });
  }

  protected dateiVerschieben({ id, name, ordnerId }: Datei): void {
    this.verschiebe(`datei ${id}`, {
      name,
      ordner: this.alleOrdner(),
      liegtIn: ordnerId,
      speichere: (ziel) => this.dateienDienst.aendern(id, { name, ordnerId: ziel }),
    });
  }

  protected ordnerLoeschen({ id, name }: Ordner): void {
    this.frage(
      {
        titel: 'Ordner löschen?',
        text: { satz: 'ordnerLoeschenFrage', werte: { name } },
        knopf: 'Löschen',
      },
      `ordner ${id}`,
      () => this.dateienDienst.ordnerLoeschen(id),
      // Der Ordner selbst lässt sich nicht wiederherstellen, deshalb ohne „Rückgängig“.
      () => this.meldung.zeige('Gelöscht'),
    );
  }

  protected dateiLoeschen({ id, name }: Datei): void {
    this.frage(
      {
        titel: 'Datei löschen?',
        text: { satz: 'dateiLoeschenFrage', werte: { name } },
        knopf: 'Löschen',
      },
      `datei ${id}`,
      () => this.dateienDienst.loeschen(id),
      () =>
        this.meldung.zeige('In den Papierkorb gelegt', 'erfolg', {
          text: 'Rückgängig',
          tun: () => this.stelleWiederHer(id),
        }),
    );
  }

  private stelleWiederHer(id: string): void {
    this.dateienDienst
      .wiederherstellen(id)
      .pipe(finalize(() => this.neu.next()))
      .subscribe(() => this.meldung.zeige('Wiederhergestellt'));
  }

  protected papierkorb(): void {
    this.oeffne(PapierkorbDialog, 'Papierkorb').subscribe(() => this.neu.next());
  }

  private benenne(daten: NameDialogDaten, danach: string): void {
    this.oeffne<boolean>(NameDialog, daten.titel, daten).subscribe((ja) =>
      this.fertig(ja && danach),
    );
  }

  private verschiebe(zeile: string, daten: VerschiebenDaten): void {
    const stelle = this.zeilen().indexOf(zeile);
    this.oeffne<string>(VerschiebenDialog, 'Verschieben', daten).subscribe((ziel) => {
      if (ziel === undefined) return this.fertig();
      this.fertig({ satz: 'verschobenNach', werte: { ordner: this.ordnerName(ziel) } });
      this.merkeZeile(zeile, stelle);
    });
  }

  private frage(
    frage: Rueckfrage,
    zeile: string,
    loesche: () => Observable<void>,
    danach: () => void,
  ): void {
    const stelle = this.zeilen().indexOf(zeile);
    this.oeffne<boolean>(RueckfrageDialog, frage.titel, frage).subscribe((ja) => {
      if (!ja) return;
      loesche()
        .pipe(finalize(() => this.neu.next()))
        .subscribe(() => {
          this.merkeZeile(zeile, stelle);
          danach();
        });
    });
  }

  private oeffne<T>(dialog: ComponentType<unknown>, titel: string, data?: unknown) {
    return this.dialog.open<T>(dialog, { ...DIALOG, data, ariaLabel: this.sprache.t(titel) })
      .closed;
  }

  /** Lädt auch ohne Erfolg neu, vielleicht gibt es den Eintrag inzwischen nicht mehr. */
  private fertig(text?: Text | false): void {
    if (text) this.meldung.zeige(text);
    this.neu.next();
  }
}
