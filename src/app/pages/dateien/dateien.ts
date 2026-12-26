import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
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
  EMPTY,
  Observable,
  Subject,
  catchError,
  combineLatest,
  finalize,
  map,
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
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { PapierkorbDialog, VerschiebenDaten, VerschiebenDialog } from './dialoge';
import { NameDialog, NameDialogDaten } from '../../shared/name-dialog';
import { DateiSymbol } from './datei-symbol';
import { Hochladen } from './hochladen';

/** Allgemeine Dateien in Ordnern: Formulare, Vorlagen und Anleitungen. */
@Component({
  selector: 'app-dateien',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    Kopfleiste,
    TPipe,
    SatzPipe,
    DateiSymbol,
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
  private readonly neu = new Subject<void>();
  private readonly aenderungen = combineLatest([
    this.neu.pipe(startWith(undefined)),
    toObservable(this.upload.angekommen),
  ]);

  private readonly ordnerStand = toSignal(
    combineLatest([toObservable(this.id), this.aenderungen]).pipe(
      switchMap(([id]) =>
        this.dateienDienst.ordner().pipe(
          map((liste) => ({ id, liste })),
          catchError(() => EMPTY),
        ),
      ),
    ),
  );
  private readonly dateiStand = toSignal(
    combineLatest([toObservable(this.id), toObservable(this.gesucht), this.aenderungen]).pipe(
      switchMap(([id, suche]) =>
        this.dateienDienst.dateien(id, suche).pipe(
          map((liste) => ({ id, suche, liste })),
          catchError(() => EMPTY),
        ),
      ),
    ),
  );

  private readonly alleOrdner = computed(() => this.ordnerStand()?.liste ?? []);
  protected readonly weg = computed(() => wegZu(this.alleOrdner(), this.id()));
  protected readonly unterordner = computed(() =>
    this.sucht() ? [] : this.alleOrdner().filter((o) => o.oberordnerId === this.id()),
  );
  /** undefined, solange geladen wird. */
  protected readonly dateien = computed(() => {
    const stand = this.dateiStand();
    const passt =
      stand &&
      // Beim Weitertippen bleiben die letzten Treffer stehen, bis die neuen da sind.
      (this.sucht() ? !!stand.suche : !stand.suche && stand.id === this.id());
    return passt ? stand.liste : undefined;
  });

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
    return this.alleOrdner().find((o) => o.id === id)?.name ?? this.sprache.t('Ganz oben');
  }

  protected zeigeOrdnerVon(): void {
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
    this.benenne('Neuer Ordner', '', 100, (name) =>
      this.dateienDienst.ordnerAnlegen({ name, oberordnerId }),
    );
  }

  protected ordnerUmbenennen({ id, name, oberordnerId }: Ordner): void {
    this.benenne('Umbenennen', name, 100, (neuerName) =>
      this.dateienDienst.ordnerAendern(id, { name: neuerName, oberordnerId }),
    );
  }

  protected dateiUmbenennen({ id, name, ordnerId }: Datei): void {
    const [stamm, endung] = teileName(name);
    this.benenne('Umbenennen', stamm, 200 - endung.length, (neu) =>
      this.dateienDienst.aendern(id, { name: neu + endung, ordnerId }),
    );
  }

  protected ordnerVerschieben({ id, name, oberordnerId }: Ordner): void {
    this.verschiebe({
      ordner: this.alleOrdner(),
      liegtIn: oberordnerId,
      ordnerId: id,
      speichere: (ziel) => this.dateienDienst.ordnerAendern(id, { name, oberordnerId: ziel }),
    });
  }

  protected dateiVerschieben({ id, name, ordnerId }: Datei): void {
    this.verschiebe({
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
      () => this.dateienDienst.ordnerLoeschen(id),
    );
  }

  protected dateiLoeschen({ id, name }: Datei): void {
    this.frage(
      {
        titel: 'Datei löschen?',
        text: { satz: 'dateiLoeschenFrage', werte: { name } },
        knopf: 'Löschen',
      },
      () => this.dateienDienst.loeschen(id),
    );
  }

  protected papierkorb(): void {
    this.oeffne(PapierkorbDialog, 'Papierkorb').subscribe(() => this.neu.next());
  }

  private benenne(
    titel: string,
    name: string,
    hoechstens: number,
    speichere: NameDialogDaten['speichere'],
  ): void {
    const daten: NameDialogDaten = { titel, name, hoechstens, speichere };
    this.oeffne(NameDialog, titel, daten).subscribe((ja) => this.fertig(ja && 'Gespeichert'));
  }

  private verschiebe(daten: VerschiebenDaten): void {
    this.oeffne(VerschiebenDialog, 'Verschieben', daten).subscribe((ja) =>
      this.fertig(ja && 'Gespeichert'),
    );
  }

  private frage(frage: Rueckfrage, loesche: () => Observable<void>): void {
    this.oeffne(RueckfrageDialog, frage.titel, frage).subscribe((ja) => {
      if (!ja) return;
      loesche()
        .pipe(finalize(() => this.neu.next()))
        .subscribe(() => this.meldung.zeige('Gelöscht'));
    });
  }

  private oeffne(dialog: ComponentType<unknown>, titel: string, data?: unknown) {
    return this.dialog.open<boolean>(dialog, { ...DIALOG, data, ariaLabel: this.sprache.t(titel) })
      .closed;
  }

  /** Lädt auch ohne Erfolg neu, vielleicht gibt es den Eintrag inzwischen nicht mehr. */
  private fertig(text?: string | false): void {
    if (text) this.meldung.zeige(text);
    this.neu.next();
  }
}
