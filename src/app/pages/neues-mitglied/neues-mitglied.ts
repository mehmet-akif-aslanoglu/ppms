import {
  Component,
  DestroyRef,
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
import { Router } from '@angular/router';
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
import { Dialog } from '@angular/cdk/dialog';
import { Observable, filter, finalize, map, merge, of, startWith, switchMap } from 'rxjs';
import { Antrag, formatAdresse, kontaktWerte } from '../../core/antrag';
import { beitragFuer, jahrText, zahlbareJahre } from '../../core/beitraege';
import { formatDatum, jahrVon, parseDatum } from '../../core/datum';
import { DEMO_MITGLIED } from '../../core/demo';
import { heute } from '../../core/heute';
import { ortZurPlz } from '../../core/orte';
import {
  GESCHLECHTER,
  Geschlecht,
  KONTAKT_ARTEN,
  Kontakt,
  KontaktArt,
  Member,
  PAY_METHODS,
  Payment,
  SOURCES,
  memberKey,
  memberNr,
} from '../../core/models';
import { AuthService, MemberService, PRO_SEITE } from '../../core/services';
import { einfach } from '../../core/suche';
import { nurZiffern, passtZumGeburtsdatum, pruefzifferStimmt } from '../../core/svn';
import { formatBetragFeld, parseBetrag } from '../../core/zahlen';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Antragsblatt } from '../../shared/antragsblatt';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { DruckService } from '../../shared/druck.service';
import { Laenderwahl } from '../../shared/laenderwahl';
import { MeldungService } from '../../shared/meldung';
import {
  ANTRAG_DATEIEN,
  betragGueltig,
  datumBisHeute,
  hoechstensOffen,
  kontaktGueltig,
  kontaktZeileGueltig,
  pflicht,
  pruefeAntragDatei,
  svnGueltig,
} from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Sprachwahl } from '../../shared/sprachwahl';
import { Textfeld } from '../../shared/textfeld';
import { DoppeltDialog, Doppelt, NamensgleichDialog, Wahl } from './doppelt-dialog';
import { Eingaben, Entwurf, Stand } from './entwurf';

const MAX_KONTAKTE = 6;
const KONTAKT_ENTFERNT = 'Kontakt entfernt';

/** Der Jahresbeitrag, wie er im Feld vorgeschlagen wird. */
const vorschlag = (jahr: number): string => formatBetragFeld(beitragFuer(jahr) ?? 20);

@Component({
  selector: 'app-neues-mitglied',
  imports: [
    ReactiveFormsModule,
    Kopfleiste,
    Laenderwahl,
    Textfeld,
    Sprachwahl,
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
  host: { '(window:beforeunload)': 'vorDemNeuladen($event)' },
})
export class NeuesMitgliedSeite implements OnDestroy {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly members = inject(MemberService);
  private readonly meldung = inject(MeldungService);
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly druck = inject(DruckService);
  protected readonly sitzung = inject(AuthService).sitzung;
  private readonly entwurf = inject(Entwurf);
  /** Wer diese Eingaben macht. */
  private readonly person = this.sitzung()?.id;

  protected readonly icon = LucideUserPlus;
  protected readonly geschlechter = GESCHLECHTER;
  /** Sprachen werden angeklickt und haben einen eigenen Abschnitt. */
  protected readonly kontaktArten = KONTAKT_ARTEN.filter((art) => art !== 'Sprache');
  protected readonly quellen = SOURCES;
  protected readonly zahlungsarten = PAY_METHODS;
  protected readonly antragDateien = ANTRAG_DATEIEN;
  protected readonly maxKontakte = MAX_KONTAKTE;
  protected readonly schritte = ['Stammdaten', 'Zahlung', 'Mitgliedsantrag'];
  private readonly eintritt = { year: jahrVon(heute()), seit: heute(), marks: {}, beratungen: [] };
  /** Bezahlt wird für heuer oder schon im Voraus für das nächste Jahr, im Dezember für beide. */
  protected readonly beitragsjahre = zahlbareJahre(this.eintritt);
  protected readonly jahrText = (jahr: number): string => jahrText(this.eintritt, jahr);

  protected readonly schritt = signal(1);
  /** Nach Schritt 2 ist das Mitglied gespeichert. Erst dann steht seine Nummer fest. */
  private readonly angelegt = signal<Member | null>(null);
  protected readonly datei = signal<File | null>(null);
  protected readonly dateiFehler = signal('');
  /** Ob „Antrag drucken“ schon gedrückt wurde. Danach ist „Fertig“ der nächste Schritt. */
  protected readonly gedruckt = signal(false);

  /** In der Demo mit erfundenen Angaben vorausgefüllt, siehe core/demo.ts. */
  protected readonly stammdaten = this.fb.group({
    titel: '',
    geschlecht: this.fb.control<Geschlecht | ''>(''),
    vorname: [DEMO_MITGLIED.vorname, pflicht],
    nachname: [DEMO_MITGLIED.nachname, pflicht],
    geburt: [DEMO_MITGLIED.geburt, [datumBisHeute, pflicht]],
    svn: [DEMO_MITGLIED.svn, svnGueltig],
    staatsangehoerigkeit: DEMO_MITGLIED.staatsangehoerigkeit,
    herkunft: DEMO_MITGLIED.herkunft,
    strasse: DEMO_MITGLIED.strasse,
    tuer: DEMO_MITGLIED.tuer,
    plz: DEMO_MITGLIED.plz,
    ort: DEMO_MITGLIED.ort,
    land: 'Österreich',
    kontakte: this.fb.array([
      this.kontakt('Mobil', DEMO_MITGLIED.mobil),
      this.kontakt('E-Mail', DEMO_MITGLIED.email),
    ]),
    sprache: DEMO_MITGLIED.sprache,
    dienstgeber: '',
    dienstgeberAdresse: '',
    dienstgeberTelefon: ['', kontaktGueltig('Arbeit')],
    quelle: '',
  });
  protected readonly beitrag = this.fb.group({
    jahr: this.beitragsjahre[0],
    betrag: [vorschlag(this.beitragsjahre[0]), [betragGueltig, hoechstensOffen(beitragFuer)]],
    datum: [heute(), datumBisHeute],
    art: PAY_METHODS[0],
    spaeter: false,
  });
  protected readonly unterschrieben = this.fb.control(false);

  private readonly werte = toSignal(
    merge(this.stammdaten.valueChanges, this.beitrag.valueChanges).pipe(
      startWith(null),
      map(() => ({ ...this.eingaben(), zahlung: this.zahlung() })),
    ),
    { requireSync: true },
  );
  /** Sonst sucht ein Doppelklick auf „Weiter“ zweimal nach der SVN. */
  private sucht = false;
  protected readonly legeAn = speicherer();
  private legtAn = false;
  /** Die Eingaben, falls die Seite während des Anlegens verlassen wurde. */
  private nachFehler: Stand | null = null;
  protected readonly legeAb = speicherer();
  /** Erst nach 400 ms. Geht es schnell, bleibt der Knopf, wie er ist. */
  protected readonly dauertLaenger = signal(false);
  /** Den Ort, der aus der PLZ kam, darf die nächste PLZ ersetzen. Getipptes bleibt. */
  private ortVonPlz = ortZurPlz(DEMO_MITGLIED.plz);

  protected readonly svnWarnung = computed(() => {
    const { svn, geburt } = this.werte().stammdaten;
    // Stimmt beides nicht, steht die Prüfziffer da.
    if (!pruefzifferStimmt(svn)) return 'Prüfziffer stimmt nicht. Bitte prüfen.';
    return passtZumGeburtsdatum(svn, geburt) ? null : 'Passt nicht zum Geburtsdatum. Bitte prüfen.';
  });

  /** So sieht das Formular am Anfang aus, in der Demo vorausgefüllt. */
  private readonly anfang = JSON.stringify(this.eingaben());
  protected readonly eingegeben = computed(() => {
    const { stammdaten, beitrag } = this.werte();
    return JSON.stringify({ stammdaten, beitrag }) !== this.anfang;
  });
  /** „Weiter“ ist in Schritt 1 schon einmal an Fehlern gescheitert. */
  private readonly gescheitert = signal(false);
  /** So viele Angaben in Schritt 1 sind dann noch zu prüfen. */
  protected readonly zuPruefen = computed(() => {
    this.werte(); // rechnet nach jeder Eingabe neu
    if (!this.gescheitert()) return 0;
    const { kontakte, ...andere } = this.stammdaten.controls;
    return [...Object.values(andere), ...kontakte.controls].filter((c) => c.invalid).length;
  });
  /** Das Feld, zu dem zuletzt gesprungen wurde. */
  private letzterFehler: HTMLElement | null = null;
  /** Nach „Abbrechen“ und wenn es das Mitglied schon gibt, bleibt beim Verlassen kein Entwurf. */
  private verworfen = false;
  /** Die Eingaben stammen von einem früheren Besuch. */
  protected readonly wiederDa = signal(false);
  private nichtDoppelt = '';

  /** Die Vorschau läuft bei jeder Eingabe mit. */
  protected readonly antrag = computed((): Antrag => {
    const { stammdaten: s, zahlung } = this.werte();
    const member = this.angelegt();
    const telefon = (['Mobil', 'Festnetz', 'Arbeit'] as const)
      .map((art) => kontaktWerte(s.kontakte, art))
      .find(Boolean);
    return {
      nr: member ? memberNr(member) : '',
      titel: s.titel.trim(),
      vorname: s.vorname,
      nachname: s.nachname,
      geburt: s.geburt,
      svn: s.svn,
      geschlecht: s.geschlecht || null,
      staatsangehoerigkeit: s.staatsangehoerigkeit,
      adresse: formatAdresse(s),
      telefon: telefon ?? '',
      email: kontaktWerte(s.kontakte, 'E-Mail'),
      sprache: s.sprache,
      dienstgeber: s.dienstgeber.trim(),
      dienstgeberAdresse: s.dienstgeberAdresse.trim(),
      dienstgeberTelefon: s.dienstgeberTelefon.trim(),
      // Wer später zahlt, hat heuer offen.
      beitragsjahr: this.beitrag.controls.spaeter.value
        ? this.beitragsjahre[0]
        : this.beitrag.controls.jahr.value,
      // Vor Schritt 2 hat noch niemand eine Zahlung eingegeben.
      zahlung: this.schritt() === 1 ? null : zahlung,
    };
  });

  constructor() {
    const stand = this.entwurf.wert;
    if (stand && stand.von === this.person) {
      this.fuelle(stand.eingaben);
      this.schritt.set(stand.schritt);
      this.ortVonPlz = stand.ortVonPlz;
      this.nichtDoppelt = stand.nichtDoppelt;
      this.wiederDa.set(true);
    }
    const { jahr, betrag } = this.beitrag.controls;
    jahr.valueChanges.pipe(takeUntilDestroyed()).subscribe((wert) => {
      // Selbst Getipptes bleibt, muss aber auch zum neuen Jahr passen.
      if (betrag.dirty) betrag.updateValueAndValidity();
      else betrag.setValue(vorschlag(wert));
    });
    const { plz, land } = this.stammdaten.controls;
    merge(plz.valueChanges, land.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.ergaenzeOrt());
    // Liegt der Antrag im Druckbereich, druckt auch Strg+P nur dieses Blatt. Vorher fehlt die Nummer.
    effect(() => this.druck.antrag.set(this.angelegt() ? this.antrag() : null));
    effect((aufraeumen) => {
      if (!this.legeAn.laeuft() && !this.legeAb.laeuft()) return this.dauertLaenger.set(false);
      const uhr = setTimeout(() => this.dauertLaenger.set(true), 400);
      aufraeumen(() => clearTimeout(uhr));
    });
    this.fokussiereSchritt();
  }

  ngOnDestroy(): void {
    // Nach dem Anlegen und nach dem Abmelden bleibt nichts liegen.
    const merken =
      !this.verworfen &&
      !this.angelegt() &&
      this.eingegeben() &&
      this.person === this.sitzung()?.id;
    const stand =
      merken && this.person
        ? {
            von: this.person,
            eingaben: this.eingaben(),
            schritt: this.schritt(),
            ortVonPlz: this.ortVonPlz,
            nichtDoppelt: this.nichtDoppelt,
          }
        : null;
    // Wird gerade angelegt, gibt es den Entwurf nur bei einem Fehler wieder, siehe anlegen().
    this.entwurf.wert = this.legtAn ? null : stand;
    this.nachFehler = stand;
    this.druck.antrag.set(null);
    this.schliesseKontaktMeldung();
  }

  /** Am Handy kommt so die passende Tastatur, für die E-Mail sorgt „inputmode“. */
  protected eingabeTyp(art: KontaktArt): string {
    return art === 'E-Mail' ? 'text' : 'tel';
  }

  protected kontaktHinzufuegen(): void {
    const { kontakte } = this.stammdaten.controls;
    const vorhanden = kontakte.getRawValue().map((k) => k.art);
    const naechste = this.kontaktArten.find((art) => !vorhanden.includes(art)) ?? 'Mobil';
    kontakte.push(this.kontakt(naechste, ''));
    this.fokussiere('.kontakt:last-of-type input');
  }

  protected kontaktEntfernen(index: number): void {
    const { kontakte } = this.stammdaten.controls;
    const zeile = kontakte.at(index);
    kontakte.removeAt(index);
    this.fokussiere('.kontakt-neu');
    if (!zeile.controls.wert.value.trim()) return;
    this.meldung.zeige(KONTAKT_ENTFERNT, 'erfolg', {
      text: 'Rückgängig',
      tun: () => {
        if (kontakte.length < MAX_KONTAKTE) kontakte.insert(index, zeile);
      },
    });
  }

  /** „Rückgängig“ gilt nur, solange die Kontakte zu sehen sind. */
  private schliesseKontaktMeldung(): void {
    if (this.meldung.meldung()?.text === KONTAKT_ENTFERNT) this.meldung.schliesse();
  }

  private ergaenzeOrt(): void {
    const { plz, ort, land } = this.stammdaten.controls;
    if (ort.value && ort.value !== this.ortVonPlz) return;
    this.ortVonPlz = land.value === 'Österreich' ? ortZurPlz(plz.value) : '';
    ort.setValue(this.ortVonPlz);
  }

  protected weiter(): void {
    this.stammdaten.markAllAsTouched();
    if (this.stammdaten.invalid) {
      this.gescheitert.set(true);
      return this.zeigeFehler();
    }
    if (this.sucht) return;
    this.sucht = true;
    const vorher = JSON.stringify(this.stammdaten.getRawValue());
    const eingabe = this.stammdaten.controls.svn.value;
    const svn = nurZiffern(eingabe);
    // Jede SVN gibt es nur einmal. Besser jetzt Bescheid sagen als erst beim Speichern.
    const mitSvn = svn
      ? this.members
          .search(eingabe)
          .pipe(map((treffer) => treffer.find((m) => nurZiffern(m.svn) === svn)))
      : of(undefined);
    mitSvn
      .pipe(
        switchMap((vergeben) =>
          vergeben
            ? of({ vergeben, gleich: undefined })
            : this.sucheGleiche().pipe(map((gleich) => ({ vergeben, gleich }))),
        ),
        finalize(() => (this.sucht = false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ vergeben, gleich }) => {
        // Während der Suche geändert: Das ist noch nicht geprüft, also in Schritt 1 bleiben.
        if (vorher !== JSON.stringify(this.stammdaten.getRawValue())) return;
        if (vergeben) this.zeigeVorhandenes(vergeben);
        else if (gleich) this.warneVorGleichem(gleich);
        else this.geheZu(2);
      });
  }

  /** Name und Geburtsdatum, so wie sie verglichen werden. */
  private angaben(): string {
    const { vorname, nachname, geburt } = this.stammdaten.getRawValue();
    const datum = parseDatum(geburt);
    return [
      einfach(vorname.trim()),
      einfach(nachname.trim()),
      datum ? formatDatum(datum) : geburt,
    ].join('|');
  }

  /**
   * Ein Mitglied mit gleichem Namen und Geburtsdatum, wenn davor noch nicht gewarnt wurde. Ist sein
   * Geburtsdatum unbekannt, genügt der gleiche Name.
   */
  private sucheGleiche(): Observable<Member | undefined> {
    const angaben = this.angaben();
    if (angaben === this.nichtDoppelt) return of(undefined);
    const { vorname, nachname } = this.stammdaten.getRawValue();
    const suche = { vorname: vorname.trim(), nachname: nachname.trim(), svn: '', nr: '' };
    const geburt = angaben.split('|')[2];
    const istGleich = (m: Member) =>
      (!m.geburt || m.geburt === geburt) &&
      einfach(m.vorname) === einfach(suche.vorname) &&
      einfach(m.nachname) === einfach(suche.nachname);
    // Die Liste kommt seitenweise. Fällt eine Seite aus, kommt nichts und es bleibt bei Schritt 1.
    const abSeite = (seite: number): Observable<Member | undefined> =>
      this.members.list(suche, seite).pipe(
        switchMap((liste) => {
          const gleich = liste.treffer.find(istGleich);
          const fertig = gleich || liste.seite * PRO_SEITE >= liste.anzahl;
          return fertig ? of(gleich) : abSeite(liste.seite + 1);
        }),
      );
    return abSeite(1);
  }

  private warneVorGleichem(member: Member): void {
    this.dialog
      .open<Wahl>(NamensgleichDialog, {
        ...DIALOG,
        data: member,
        ariaLabel: this.sprache.t('Gibt es dieses Mitglied schon?'),
      })
      .closed.subscribe((wahl) => {
        if (wahl === 'akte') this.router.navigate(['/mitglieder', memberKey(member)]);
        if (wahl !== 'anlegen') return;
        this.nichtDoppelt = this.angaben();
        this.geheZu(2);
      });
  }

  /** Ohne eigene Eingaben sofort zur Liste. Wer über das Menü geht, behält sie dagegen. */
  protected abbrechen(): void {
    if (this.legeAn.laeuft()) return;
    if (!this.eingegeben()) return this.zurListe();
    this.frageVerwerfen(() => this.zurListe());
  }

  private zurListe(): void {
    this.verworfen = true;
    this.router.navigate(['/mitglieder']);
  }

  /** Leert das Formular, wenn die Eingaben von einem früheren Besuch nicht mehr gebraucht werden. */
  protected verwerfen(): void {
    if (this.legeAn.laeuft()) return;
    this.frageVerwerfen(() => {
      this.fuelle(JSON.parse(this.anfang));
      this.stammdaten.markAsUntouched();
      this.beitrag.markAsUntouched();
      this.gescheitert.set(false);
      this.ortVonPlz = ortZurPlz(DEMO_MITGLIED.plz);
      this.nichtDoppelt = '';
      this.entwurf.wert = null;
      this.wiederDa.set(false);
      this.geheZu(1);
    });
  }

  private frageVerwerfen(danach: () => void): void {
    const frage: Rueckfrage = {
      titel: 'Eingaben verwerfen?',
      text: 'Was du eingegeben hast, ist noch nicht gespeichert.',
      knopf: 'Verwerfen',
      abbrechen: 'Weiter bearbeiten',
    };
    this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        data: frage,
        ariaLabel: this.sprache.t(frage.titel),
      })
      .closed.pipe(filter(Boolean))
      .subscribe(danach);
  }

  /** Beim Neuladen oder Schließen des Tabs fragt der Browser nach. */
  protected vorDemNeuladen(ereignis: Event): void {
    const ungespeichert = this.angelegt() ? this.datei() !== null : this.eingegeben();
    // Beim Abmelden oder Personenwechsel muss die Seite ohne Rückfrage neu laden können.
    if (ungespeichert && this.sitzung()?.id === this.person) ereignis.preventDefault();
  }

  private eingaben(): Eingaben {
    return { stammdaten: this.stammdaten.getRawValue(), beitrag: this.beitrag.getRawValue() };
  }

  private fuelle({ stammdaten, beitrag }: Eingaben): void {
    // Zuerst so viele Kontaktzeilen anlegen, wie es Werte gibt.
    const { kontakte } = this.stammdaten.controls;
    kontakte.clear({ emitEvent: false });
    for (const { art, wert } of stammdaten.kontakte) {
      kontakte.push(this.kontakt(art, wert), { emitEvent: false });
    }
    this.stammdaten.setValue(stammdaten);
    this.beitrag.setValue(beitrag);
    // Ein selbst getippter Betrag bleibt auch nach dem Zurückkommen beim Wechsel des Jahres stehen.
    const { betrag } = this.beitrag.controls;
    if (beitrag.betrag === vorschlag(beitrag.jahr)) betrag.markAsPristine();
    else betrag.markAsDirty();
  }

  private zeigeVorhandenes(member: Member): void {
    const key = memberKey(member);
    const data: Doppelt = {
      member,
      aktivieren: () => this.members.setStatus(key, 'Aktiv'),
    };
    this.dialog
      .open<boolean>(DoppeltDialog, {
        ...DIALOG,
        data,
        ariaLabel: this.sprache.t('Diese SVN gibt es schon'),
      })
      .closed.subscribe((zurAkte) => {
        if (!zurAkte) return this.fokussiere('.svn input', true);
        // Diese Person gibt es schon, ihre Daten gehören nicht ins nächste neue Mitglied.
        this.verworfen = true;
        this.router.navigate(['/mitglieder', key]);
      });
  }

  protected geheZu(schritt: number): void {
    this.schritt.set(schritt);
    window.scrollTo({ top: 0 });
    this.schliesseKontaktMeldung();
    this.fokussiereSchritt();
  }

  private fokussiereSchritt(): void {
    if (this.schritt() === 1) {
      // Nur mit Maus, am Handy würde die Tastatur aufspringen.
      if (window.matchMedia('(hover: hover)').matches) this.fokussiere('.vorname input');
    } else if (this.schritt() === 2) {
      this.fokussiere(this.beitrag.controls.spaeter.value ? '.haken input' : '.eingabe');
    } else this.fokussiere('.drucken');
  }

  protected drucken(): void {
    this.gedruckt.set(true);
    this.druck.drucke();
  }

  protected dateiGewaehlt(eingabe: HTMLInputElement): void {
    const datei = eingabe.files?.[0];
    eingabe.value = ''; // sonst löst dieselbe Datei beim zweiten Mal nichts aus
    if (!datei) return;
    const fehler = pruefeAntragDatei(datei);
    this.dateiFehler.set(fehler);
    this.datei.set(fehler ? null : datei);
  }

  protected anlegen(): void {
    this.beitrag.markAllAsTouched();
    const zahlung = this.zahlung();
    if (!zahlung && !this.beitrag.controls.spaeter.value) return this.zeigeFehler();
    const { sprache, kontakte, ...werte } = this.stammdaten.getRawValue();
    // Gespeichert werden die Sprachen als ein Kontakt, leere übergeht der Server.
    const neu = {
      ...werte,
      kontakte: [...kontakte, { art: 'Sprache' as const, wert: sprache }],
      zahlung,
    };
    this.legeAn(
      () => {
        this.legtAn = true;
        return this.members.create(neu).pipe(
          finalize(() => {
            this.legtAn = false;
            const angemeldet = this.person === this.sitzung()?.id;
            if (!this.angelegt() && angemeldet) this.entwurf.wert ??= this.nachFehler;
          }),
        );
      },
      ({ member }) => {
        this.angelegt.set(member);
        // Ohne Meldung: Name und Nummer stehen im nächsten Schritt, dort läge sie über „Fertig“.
        if (!this.destroyRef.destroyed) this.geheZu(3);
      },
    );
  }

  /** Legt den unterschriebenen Antrag ab, wenn es schon einen gibt, und öffnet die Akte. */
  protected fertig(): void {
    const key = memberKey(this.angelegt()!);
    const oeffneAkte = () => this.router.navigate(['/mitglieder', key]);
    if (!this.unterschrieben.value && !this.datei()) return void oeffneAkte();
    this.legeAb(
      () => this.members.antragAblegen(key, this.unterschrieben.value, this.datei()),
      () => {
        this.meldung.zeige('Antrag gespeichert');
        oeffneAkte();
      },
    );
  }

  /** Die Zahlung aus Schritt 2 oder null, wenn später gezahlt wird oder dort etwas nicht stimmt. */
  private zahlung(): Payment | null {
    if (this.beitrag.controls.spaeter.value || this.beitrag.invalid) return null;
    const { jahr, datum, betrag, art } = this.beitrag.getRawValue();
    return { jahr, datum, art, betrag: parseBetrag(betrag)! };
  }

  private kontakt(art: KontaktArt, wert: string) {
    return this.fb.group<Kontakt>({ art, wert }, { validators: kontaktZeileGueltig });
  }

  private zeigeFehler(): void {
    this.letzterFehler = null;
    this.naechsterFehler();
  }

  /** Springt der Reihe nach zu den Feldern mit einem Fehler, nach dem letzten wieder zum ersten. */
  protected naechsterFehler(): void {
    // Eine neue Kontaktzeile zeigt ihren Fehler sonst erst nach dem Verlassen.
    if (this.schritt() === 1) this.stammdaten.markAllAsTouched();
    this.nachDemZeichnen(() => {
      const felder = [
        ...this.host.nativeElement.querySelectorAll<HTMLElement>('[aria-invalid="true"]'),
      ];
      const nr = this.letzterFehler ? felder.indexOf(this.letzterFehler) + 1 : 0;
      this.letzterFehler = felder[nr % felder.length] ?? null;
      this.letzterFehler?.focus();
    });
  }

  private fokussiere(auswahl: string, markieren = false): void {
    this.nachDemZeichnen(() => {
      const feld = this.host.nativeElement.querySelector<HTMLElement>(auswahl);
      feld?.focus();
      if (markieren) (feld as HTMLInputElement | null)?.select();
    });
  }

  private nachDemZeichnen(tun: () => void): void {
    afterNextRender({ read: tun }, { injector: this.injector });
  }
}
