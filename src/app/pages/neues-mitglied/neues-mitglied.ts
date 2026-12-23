import {
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LucideCheck,
  LucideChevronLeft,
  LucideChevronRight,
  LucidePlus,
  LucidePrinter,
  LucideUpload,
  LucideUserPlus,
  LucideX,
} from '@lucide/angular';
import { map, merge, startWith } from 'rxjs';
import { Antrag, formatAdresse, kontaktWerte } from '../../core/antrag';
import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import {
  GESCHLECHTER,
  KONTAKT_ARTEN,
  Kontakt,
  KontaktArt,
  PAY_METHODS,
  Payment,
  SOURCES,
  memberKey,
  memberNr,
} from '../../core/models';
import { AuthService, MemberService } from '../../core/services';
import { parseBetrag } from '../../core/zahlen';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Antragsblatt } from '../../shared/antragsblatt';
import { DruckService } from '../../shared/druck.service';
import { MeldungService } from '../../shared/meldung';
import { betragGueltig, datumBisHeute, pflicht, svnPasst } from '../../shared/pruefungen';
import { Textfeld } from '../../shared/textfeld';

const MAX_KONTAKTE = 6;
const MAX_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'app-neues-mitglied',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Kopfleiste,
    Textfeld,
    Antragsblatt,
    TPipe,
    SatzPipe,
    LucideCheck,
    LucideChevronLeft,
    LucideChevronRight,
    LucidePlus,
    LucidePrinter,
    LucideUpload,
    LucideX,
  ],
  templateUrl: './neues-mitglied.html',
  styleUrl: './neues-mitglied.css',
})
export class NeuesMitgliedSeite implements OnDestroy {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly members = inject(MemberService);
  private readonly meldung = inject(MeldungService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly druck = inject(DruckService);
  protected readonly sitzung = inject(AuthService).sitzung;

  protected readonly icon = LucideUserPlus;
  protected readonly geschlechter = GESCHLECHTER;
  protected readonly kontaktArten = KONTAKT_ARTEN;
  protected readonly quellen = SOURCES;
  protected readonly zahlungsarten = PAY_METHODS;
  protected readonly maxKontakte = MAX_KONTAKTE;
  protected readonly schritte = ['Stammdaten', 'Zahlung und Vertrag'];
  /** Bezahlt wird für heuer oder schon im Voraus für das nächste Jahr. */
  protected readonly beitragsjahre = [jahrVon(heute()), jahrVon(heute()) + 1];

  protected readonly schritt = signal(1);
  protected readonly datei = signal<File | null>(null);
  protected readonly dateiFehler = signal('');

  /** Für die Demo mit erfundenen Angaben vorausgefüllt. */
  protected readonly stammdaten = this.fb.group({
    titel: '',
    geschlecht: GESCHLECHTER[0],
    vorname: ['Test', pflicht],
    nachname: ['Muster', pflicht],
    geburt: ['01.01.1980', [datumBisHeute, pflicht]],
    svn: ['1237 010180', svnPasst],
    staatsangehoerigkeit: 'Österreich',
    herkunft: 'Türkei',
    strasse: 'Musterstraße 1',
    tuer: '2/7',
    plz: '1100',
    ort: 'Wien',
    land: 'Österreich',
    kontakte: this.fb.array([
      this.kontakt('Mobil', '+43 660 000 00 00'),
      this.kontakt('E-Mail', 'test.muster@example.com'),
      this.kontakt('Sprache', 'Türkisch, Deutsch'),
    ]),
    quelle: SOURCES[0],
  });
  protected readonly vertrag = this.fb.group({
    jahr: this.beitragsjahre[0],
    betrag: ['20,00', betragGueltig],
    datum: [heute(), datumBisHeute],
    art: PAY_METHODS[0],
    antragUnterschrieben: false,
  });

  private readonly werte = toSignal(
    merge(this.stammdaten.valueChanges, this.vertrag.valueChanges).pipe(
      startWith(null),
      map(() => ({ stammdaten: this.stammdaten.getRawValue(), zahlung: this.zahlung() })),
    ),
    { requireSync: true },
  );
  private readonly nummer = toSignal(this.members.nextNumber());

  /** Die Vorschau läuft bei jeder Eingabe mit. */
  protected readonly antrag = computed((): Antrag => {
    const { stammdaten: s, zahlung } = this.werte();
    const nummer = this.nummer();
    const telefon = (['Mobil', 'Festnetz', 'Arbeit'] as const)
      .map((art) => kontaktWerte(s.kontakte, art))
      .find(Boolean);
    return {
      nr: nummer ? memberNr(nummer) : '',
      vorname: s.vorname,
      nachname: s.nachname,
      geburt: s.geburt,
      svn: s.svn,
      geschlecht: s.geschlecht,
      adresse: formatAdresse(s),
      telefon: telefon ?? '',
      email: kontaktWerte(s.kontakte, 'E-Mail'),
      sprache: kontaktWerte(s.kontakte, 'Sprache'),
      beitragsjahr: this.vertrag.controls.jahr.value,
      zahlung,
    };
  });

  constructor() {
    const { geburt, svn } = this.stammdaten.controls;
    geburt.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => svn.updateValueAndValidity());
    // Liegt der Antrag im Druckbereich, druckt auch Strg+P nur dieses Blatt.
    effect(() => this.druck.antrag.set(this.antrag()));
  }

  ngOnDestroy(): void {
    this.druck.antrag.set(null);
  }

  protected kontaktHinzufuegen(): void {
    const { kontakte } = this.stammdaten.controls;
    const vorhanden = kontakte.getRawValue().map((k) => k.art);
    const naechste = KONTAKT_ARTEN.find((art) => !vorhanden.includes(art)) ?? 'Mobil';
    kontakte.push(this.kontakt(naechste, ''));
    this.fokussiere('.kontakt:last-of-type select');
  }

  protected kontaktEntfernen(index: number): void {
    this.stammdaten.controls.kontakte.removeAt(index);
    this.fokussiere('.kontakt-neu');
  }

  protected weiter(): void {
    this.stammdaten.markAllAsTouched();
    if (this.stammdaten.invalid) return this.zeigeFehler();
    this.geheZu(2);
  }

  protected geheZu(schritt: number): void {
    this.schritt.set(schritt);
    window.scrollTo({ top: 0 });
    this.fokussiere('.eingabe');
  }

  protected dateiGewaehlt(eingabe: HTMLInputElement): void {
    const datei = eingabe.files?.[0];
    eingabe.value = ''; // sonst löst dieselbe Datei beim zweiten Mal nichts aus
    if (!datei) return;
    const erlaubt = datei.type === 'application/pdf' || datei.type.startsWith('image/');
    const fehler = !erlaubt
      ? 'Nur PDF oder Foto möglich'
      : datei.size > MAX_BYTES
        ? 'Die Datei ist größer als 10 MB'
        : '';
    this.dateiFehler.set(fehler);
    this.datei.set(fehler ? null : datei);
  }

  protected anlegen(): void {
    this.vertrag.markAllAsTouched();
    const zahlung = this.zahlung();
    if (!zahlung) return this.zeigeFehler();
    this.members
      .create({
        ...this.stammdaten.getRawValue(),
        antragUnterschrieben: this.vertrag.controls.antragUnterschrieben.value,
        antragDatei: this.datei(),
        zahlung,
      })
      .subscribe(({ member }) => {
        this.meldung.zeige('Mitglied angelegt');
        this.router.navigate(['/mitglieder', memberKey(member)]);
      });
  }

  /** Die Zahlung aus Schritt 2 oder null, solange dort etwas nicht stimmt. */
  private zahlung(): Payment | null {
    if (this.vertrag.invalid) return null;
    const { jahr, datum, betrag, art } = this.vertrag.getRawValue();
    return { jahr, datum, art, betrag: parseBetrag(betrag)! };
  }

  private kontakt(art: KontaktArt, wert: string) {
    return this.fb.group<Kontakt>({ art, wert });
  }

  private zeigeFehler(): void {
    this.fokussiere('[aria-invalid="true"]');
  }

  private fokussiere(auswahl: string): void {
    afterNextRender(
      { read: () => this.host.nativeElement.querySelector<HTMLElement>(auswahl)?.focus() },
      { injector: this.injector },
    );
  }
}
