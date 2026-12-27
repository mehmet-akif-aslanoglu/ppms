import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Observable, Subject, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { formatDatum, parseDatum } from '../../../src/app/core/datum';
import { heute } from '../../../src/app/core/heute';
import { pruefeKontakt } from '../../../src/app/core/kontakte';
import { SatzPipe, TPipe } from '../../../src/app/i18n/pipes';
import { SpracheService } from '../../../src/app/i18n/sprache.service';
import { fehler, kontaktGueltig, pflicht } from '../../../src/app/shared/pruefungen';
import { Textfeld } from '../../../src/app/shared/textfeld';
import { Buchung, Leistung, Tag, fehlercode, fehlertext } from './buchung';

/** Gebucht wird ab morgen und höchstens 60 Tage voraus, je Anfrage höchstens 31 Tage. */
const FENSTER: [number, number][] = [
  [1, 31],
  [32, 60],
];
/** So viele Tage stehen auf einmal da. */
const TAGE_JE_SCHRITT = 6;

const inTagen = (n: number): string => {
  const datum = parseDatum(heute())!;
  datum.setDate(datum.getDate() + n);
  return formatDatum(datum);
};

/** Nur solche Adressen nimmt der Server, alles andere könnte der Mailversand anders lesen. */
const einfacheAdresse: ValidatorFn = ({ value }) => {
  const adresse = String(value).trim();
  // Fehlt etwas ganz oder sind es mehrere, sagen das schon die anderen Prüfungen.
  if (!adresse || adresse.includes(',') || pruefeKontakt('E-Mail', adresse)) return null;
  return /^[A-Za-z0-9._%+'-]+@/.test(adresse)
    ? null
    : fehler("Vor dem @ bitte nur Buchstaben ohne Umlaute, Ziffern und . _ % + - '");
};

/** Bei Kontakten sind mehrere mit Beistrich erlaubt, hier aber nicht. */
const einWert =
  (meldung: string): ValidatorFn =>
  ({ value }) =>
    String(value).includes(',') ? fehler(meldung) : null;

interface Antwort {
  tage: Tag[];
  /** Es sind alle 60 Tage geladen. */
  alles: boolean;
}

interface Auftrag {
  leistungId: string;
  /** „weitere“ hängt das zweite Fenster an. */
  was: 'anfang' | 'alles' | 'weitere';
}

@Component({
  selector: 'app-buchen',
  imports: [ReactiveFormsModule, Textfeld, TPipe, SatzPipe],
  templateUrl: './buchen.html',
  styleUrl: './buchen.css',
  host: { class: 'stapel' },
})
export class Buchen {
  private readonly buchung = inject(Buchung);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly sprache = inject(SpracheService);
  protected readonly fehlertext = fehlertext;

  protected readonly form = new FormGroup({
    leistungId: new FormControl('', { nonNullable: true, validators: pflicht }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [pflicht, einWert('Bitte ohne Beistrich eingeben')],
    }),
    telefon: new FormControl('', {
      nonNullable: true,
      validators: [
        pflicht,
        einWert('Bitte nur eine Telefonnummer eingeben'),
        kontaktGueltig('Mobil'),
      ],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [
        pflicht,
        einWert('Bitte nur eine E-Mail-Adresse eingeben'),
        kontaktGueltig('E-Mail'),
        einfacheAdresse,
      ],
    }),
    nachricht: new FormControl('', { nonNullable: true }),
    datenschutz: new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue }),
  });

  protected readonly leistungen = signal<Leistung[] | null>(null);
  protected readonly gruppen = computed(() => {
    const gruppen = new Map<string, Leistung[]>();
    for (const l of this.leistungen() ?? []) {
      gruppen.set(l.gruppe, [...(gruppen.get(l.gruppe) ?? []), l]);
    }
    return [...gruppen].map(([name, leistungen]) => ({ name, leistungen }));
  });
  /** Ohne Leistungen gibt es kein Formular. */
  protected readonly ladeFehler = signal<string | null>(null);

  protected readonly tage = signal<Tag[]>([]);
  protected readonly laedtZeiten = signal(false);
  protected readonly zeitenFehler = signal<string | null>(null);
  private readonly alles = signal(false);
  private readonly anzahl = signal(TAGE_JE_SCHRITT);
  protected readonly sichtbar = computed(() => this.tage().slice(0, this.anzahl()));
  protected readonly gibtMehr = computed(() => this.tage().length > this.anzahl() || !this.alles());
  protected readonly datum = signal('');
  protected readonly von = signal('');
  protected readonly zeiten = computed(
    () => this.tage().find((t) => t.datum === this.datum())?.zeiten ?? [],
  );

  protected readonly versucht = signal(false);
  protected readonly sendet = signal(false);
  /** Die Meldung über dem Knopf, als Fehlercode oder „vergeben“. */
  protected readonly meldung = signal<string | null>(null);
  /** Die verkürzte E-Mail-Adresse, sobald die Anfrage angekommen ist. */
  protected readonly gesendet = signal('');
  private readonly erfolg = viewChild<ElementRef<HTMLElement>>('erfolg');

  private readonly auftraege = new Subject<Auftrag>();

  constructor() {
    this.auftraege
      .pipe(
        // Wer die Leistung wechselt, bekommt nie mehr die Zeiten der vorigen.
        switchMap((auftrag) =>
          this.hole(auftrag).pipe(catchError((e) => of({ fehler: fehlercode(e) }))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((antwort) => this.zeige(antwort));
    this.form.controls.leistungId.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.tage.set([]);
      this.anzahl.set(TAGE_JE_SCHRITT);
      this.datum.set('');
      this.von.set('');
      this.meldung.set(null);
      this.ladeZeiten('anfang');
    });
    this.ladeLeistungen();
  }

  protected ladeLeistungen(): void {
    this.ladeFehler.set(null);
    this.buchung.leistungen().subscribe({
      next: (leistungen) => this.leistungen.set(leistungen),
      error: (e) => this.ladeFehler.set(fehlercode(e)),
    });
  }

  protected ladeZeiten(was: Auftrag['was']): void {
    const leistungId = this.form.controls.leistungId.value;
    this.zeitenFehler.set(null);
    this.laedtZeiten.set(!!leistungId);
    if (leistungId) this.auftraege.next({ leistungId, was });
  }

  protected weitereTage(): void {
    if (this.laedtZeiten()) return;
    if (this.tage().length > this.anzahl()) this.anzahl.update((n) => n + TAGE_JE_SCHRITT);
    else this.ladeZeiten('weitere');
  }

  protected waehleTag(datum: string): void {
    this.datum.set(datum);
    this.von.set('');
  }

  protected senden(): void {
    if (this.sendet()) return;
    this.versucht.set(true);
    this.form.markAllAsTouched();
    this.meldung.set(null);
    if (this.form.invalid || !this.von()) {
      this.zumErstenFehler();
      return;
    }
    const werte = this.form.getRawValue();
    this.sendet.set(true);
    this.buchung
      .buchen({
        ...werte,
        name: werte.name.trim(),
        telefon: werte.telefon.trim(),
        email: werte.email.trim(),
        nachricht: werte.nachricht.trim(),
        datum: this.datum(),
        von: this.von(),
        sprache: this.sprache.sprache(),
      })
      .subscribe({
        next: (antwort) => {
          this.sendet.set(false);
          if (!antwort) {
            this.zeitVergeben();
            return;
          }
          this.gesendet.set(antwort.an);
          afterNextRender(() => this.erfolg()?.nativeElement.focus(), { injector: this.injector });
        },
        error: (e) => {
          this.sendet.set(false);
          this.abgelehnt(e);
        },
      });
  }

  private zeitVergeben(): void {
    this.meldung.set('vergeben');
    this.von.set('');
    this.ladeZeiten(this.alles() ? 'alles' : 'anfang');
  }

  private abgelehnt(e: { error?: { felder?: unknown } }): void {
    this.meldung.set(fehlercode(e));
    const felder = e.error?.felder;
    if (!Array.isArray(felder)) return;
    for (const [name, control] of Object.entries<AbstractControl>(this.form.controls)) {
      if (felder.includes(name)) control.setErrors(fehler('Bitte prüfen'));
    }
    if (felder.includes('datum') || felder.includes('von')) {
      this.von.set('');
      this.ladeZeiten(this.alles() ? 'alles' : 'anfang');
    }
  }

  private hole({ leistungId, was }: Auftrag): Observable<Antwort> {
    const fenster = ([von, bis]: [number, number]) =>
      this.buchung.zeiten(leistungId, inTagen(von), inTagen(bis));
    const [erstes, zweites] = FENSTER;
    if (was === 'weitere') {
      return fenster(zweites).pipe(
        map((tage) => ({ tage: [...this.tage(), ...tage], alles: true })),
      );
    }
    if (was === 'alles') {
      return forkJoin([fenster(erstes), fenster(zweites)]).pipe(
        map(([a, b]) => ({ tage: [...a, ...b], alles: true })),
      );
    }
    // Ist in den ersten Wochen nichts frei, wird gleich weiter hinten gesucht.
    return fenster(erstes).pipe(
      switchMap((tage) =>
        tage.length
          ? of({ tage, alles: false })
          : fenster(zweites).pipe(map((spaeter) => ({ tage: spaeter, alles: true }))),
      ),
    );
  }

  private zeige(antwort: Antwort | { fehler: string }): void {
    this.laedtZeiten.set(false);
    if ('fehler' in antwort) {
      this.zeitenFehler.set(antwort.fehler);
      return;
    }
    // „Weitere Tage“ zeigt gleich die nachgeladenen.
    if (this.tage().length && antwort.tage.length > this.tage().length) {
      this.anzahl.update((n) => Math.max(n, this.tage().length) + TAGE_JE_SCHRITT);
    }
    this.tage.set(antwort.tage);
    this.alles.set(antwort.alles);
    const gewaehlt = antwort.tage.find((t) => t.datum === this.datum());
    if (!gewaehlt) this.datum.set('');
    if (!gewaehlt?.zeiten.includes(this.von())) this.von.set('');
  }

  /** Der Fokus geht zum ersten Feld, das fehlt, in der Reihenfolge der Seite. */
  private zumErstenFehler(): void {
    const c = this.form.controls;
    const fehlt = [
      ['leistungId', c.leistungId.invalid],
      ['zeit', !this.von()],
      ['name', c.name.invalid],
      ['telefon', c.telefon.invalid],
      ['email', c.email.invalid],
      ['datenschutz', c.datenschutz.invalid],
    ].find(([, ungueltig]) => ungueltig);
    this.host.nativeElement
      .querySelector<HTMLElement>(`[data-feld="${fehlt?.[0]}"] :is(select, input, button)`)
      ?.focus();
  }
}
