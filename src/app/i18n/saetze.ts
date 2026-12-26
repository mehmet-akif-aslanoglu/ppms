/**
 * Ganze Sätze mit Platzhaltern. Sätze mit Zahlen oder Datum nie aus einzelnen Wörtern zusammensetzen,
 * weil die Wortstellung im Türkischen anders ist.
 */
export const SAETZE = {
  begruessung: { de: 'Hallo {name}, schön, dass du da bist', tr: 'Merhaba {name}, hoş geldin' },
  stand: { de: '{monat} {jahr} · Stand {datum}', tr: '{monat} {jahr} · {datum} itibarıyla' },
  plusImMonat: { de: '+{n} im {monat}', tr: '{monat} ayında +{n}' },
  prozentVs: {
    de: '{prozent} zum gleichen Zeitraum {jahr}',
    tr: '{jahr} yılının aynı dönemine göre {prozent}',
  },
  wenigerAls: {
    de: '{n} weniger als im gleichen Zeitraum {jahr}',
    tr: '{jahr} yılının aynı dönemine göre {n} daha az',
  },
  mehrAls: {
    de: '{n} mehr als im gleichen Zeitraum {jahr}',
    tr: '{jahr} yılının aynı dönemine göre {n} daha fazla',
  },
  bezogenAuf: { de: 'Bezogen auf alle {n} Mitglieder', tr: 'Tüm {n} üyeye göre' },
  beitraegeJahr: { de: 'Beiträge {jahr}', tr: 'Aidatlar {jahr}' },
  neueJahr: { de: 'Neue Mitglieder {jahr}', tr: 'Yeni üyeler {jahr}' },
  beratungenJahr: { de: 'Beratungen {jahr}', tr: 'Danışmanlıklar {jahr}' },
  beratungenNachThema: {
    de: 'Beratungen {jahr} nach Berater:in und Thema',
    tr: '{jahr} danışmanlıkları, danışman ve konuya göre',
  },
  beitraegeSpanne: { de: 'Beiträge {von}–{bis}', tr: 'Aidatlar {von}–{bis}' },
  alter: { de: '{n} Jahre', tr: '{n} yaş' },
  alterEins: { de: '{n} Jahr', tr: '{n} yaş' },
  mitgliedsdauer: { de: '{n} Jahre', tr: '{n} yıl' },
  mitgliedsdauerEins: { de: '{n} Jahr', tr: '{n} yıl' },
  anzahlInJahr: { de: '{n} in {jahr}', tr: '{jahr} yılında {n}' },
  seitJahr: { de: 'seit {jahr}', tr: '{jahr} yılından beri' },
  zuletzt: { de: 'zuletzt {datum}', tr: 'son: {datum}' },
  jahreBezahlt: { de: '{n} von {gesamt} Jahren bezahlt', tr: '{gesamt} yılın {n} yılı ödendi' },
  jahreBezahltEins: { de: '{n} von {gesamt} Jahr bezahlt', tr: '{gesamt} yılın {n} yılı ödendi' },
  jahreOffen: { de: '{jahre} offen', tr: '{jahre} ödenmedi' },
  jahrBezahltAm: { de: '{jahr} bezahlt am {datum}', tr: '{jahr} aidatı {datum} tarihinde ödendi' },
  beitragBar: {
    de: 'Mitgliedsbeitrag {jahr}: {betrag}, bar bezahlt am {datum}',
    tr: '{jahr} üyelik aidatı: {betrag}, {datum} tarihinde nakit ödendi',
  },
  beitragKarte: {
    de: 'Mitgliedsbeitrag {jahr}: {betrag}, mit Bankomatkarte bezahlt am {datum}',
    tr: '{jahr} üyelik aidatı: {betrag}, {datum} tarihinde banka kartıyla ödendi',
  },
  beitragUeberweisung: {
    de: 'Mitgliedsbeitrag {jahr}: {betrag}, per Überweisung bezahlt am {datum}',
    tr: '{jahr} üyelik aidatı: {betrag}, {datum} tarihinde havaleyle ödendi',
  },
  beitragOffen: { de: 'Mitgliedsbeitrag {jahr}: offen', tr: '{jahr} üyelik aidatı: ödenmedi' },
  anzahlBeratungen: {
    de: '{n} von {gesamt} Beratungen',
    tr: 'Toplam {gesamt} danışmanlıktan {n} tanesi',
  },
  seiteVon: { de: 'Seite {n} von {gesamt}', tr: 'Sayfa {n} / {gesamt}' },
  nochOffen: { de: 'noch {betrag} offen', tr: '{betrag} daha ödenecek' },
  jahrTeilweise: {
    de: '{jahr} teilweise bezahlt, noch {betrag} offen',
    tr: '{jahr} kısmen ödendi, {betrag} daha ödenecek',
  },
  hoechstensOffen: { de: 'Es sind nur noch {betrag} offen', tr: 'Yalnızca {betrag} açık kaldı' },
  sperrenFrage: {
    de: '{name} wird sofort abgemeldet und kann sich nicht mehr anmelden.',
    tr: '{name} hemen oturumdan çıkarılır ve artık giriş yapamaz.',
  },
  anzahlMitglieder: { de: '{n} von {gesamt} Mitgliedern', tr: 'Toplam {gesamt} üyeden {n} tanesi' },
  treffer: { de: '{n} Treffer für {filter}', tr: '{filter} için {n} sonuç' },
  filterTeil: { de: '{feld} „{wert}“', tr: '{feld} “{wert}”' },
  schritt: { de: 'Schritt {n} von {gesamt} · {titel}', tr: 'Adım {n} / {gesamt} · {titel}' },
  angelegtAmVon: {
    de: 'Angelegt am {datum} von {name}',
    tr: '{datum} tarihinde {name} tarafından oluşturuldu',
  },
  angelegtVon: { de: 'Angelegt von {name}', tr: 'Oluşturan: {name}' },
  loeschenFrage: {
    de: '{name} wird mit allen Beratungen, Terminen, Zahlungen und Notizen gelöscht. Das lässt sich nicht rückgängig machen.',
    tr: '{name}, tüm danışmanlık, randevu, ödeme ve not kayıtlarıyla birlikte silinecek. Bu işlem geri alınamaz.',
  },
  loeschenFrageBackend: {
    de: '{name} wird mit allen Beratungen, Terminen und Notizen gelöscht. Die Zahlungen und die hochgeladenen Dateien bleiben. Das lässt sich nicht rückgängig machen.',
    tr: '{name}, tüm danışmanlık, randevu ve not kayıtlarıyla birlikte silinecek. Ödemeler ve yüklenen dosyalar saklanır. Bu işlem geri alınamaz.',
  },
  minuten: { de: '{n} Min.', tr: '{n} dk.' },
  weitereTermine: { de: '+{n} weitere', tr: '+{n} daha' },
  kalenderwoche: { de: 'Kalenderwoche {n}', tr: '{n}. hafta' },
  anzahlTermine: { de: '{n} Termine', tr: '{n} randevu' },
  anzahlTermineEins: { de: '{n} Termin', tr: '{n} randevu' },
  anzahlAnwesend: { de: '{n} von {gesamt} da', tr: '{n}/{gesamt} kişi burada' },
  tagGeaendert: {
    de: 'Jemand hat den {datum} inzwischen geändert. Bitte dort noch einmal eintragen.',
    tr: '{datum} tarihini bu arada başka biri değiştirdi. Lütfen orada yeniden girin.',
  },
  unpassendeTermine: { de: '{n} Termine passen nicht mehr', tr: '{n} randevu artık uymuyor' },
  unpassendeTermineEins: { de: '{n} Termin passt nicht mehr', tr: '{n} randevu artık uymuyor' },
  nochTermine: { de: 'Noch {n} von {gesamt}', tr: '{gesamt} randevudan {n} tanesi kaldı' },
  freieDauer: { de: 'Je {n} Minuten', tr: 'Her biri {n} dakika' },
  tageOhnePlan: {
    de: '{n} Tage ohne Eintrag im Dienstplan',
    tr: '{n} gün için çalışma planı girilmemiş',
  },
  tageOhnePlanEins: {
    de: '{n} Tag ohne Eintrag im Dienstplan',
    tr: '{n} gün için çalışma planı girilmemiş',
  },
  abTag: { de: 'ab {tag}', tr: '{tag} gününden itibaren' },
  neuerTerminUm: {
    de: 'Neuer Termin um {zeit}, {spalte}',
    tr: 'Saat {zeit} yeni randevu, {spalte}',
  },
  absagenFrage: {
    de: 'Der Termin von {name} am {datum} um {zeit} wird abgesagt und die Zeit wieder frei. {name} wird nicht automatisch benachrichtigt.',
    tr: '{name} adına {datum} tarihinde saat {zeit} için alınan randevu iptal edilecek ve bu saat yeniden boşalacak. {name} otomatik olarak bilgilendirilmez.',
  },
  terminDoppelt: {
    de: '{name} hat am {datum} schon einen Termin von {von} bis {bis}. Trotzdem noch einen anlegen?',
    tr: '{name} adına {datum} tarihinde {von}–{bis} arasında zaten bir randevu var. Yine de yeni randevu kaydedilsin mi?',
  },
  nichtVor: {
    de: 'Das Datum darf nicht vor dem {datum} liegen',
    tr: 'Tarih {datum} tarihinden önce olamaz',
  },
  nichtNach: {
    de: 'Das Datum darf nicht nach dem {datum} liegen',
    tr: 'Tarih {datum} tarihinden sonra olamaz',
  },
  fuerPerson: { de: 'Für {name}', tr: '{name} için' },
  ueberfaelligSeit: { de: 'Überfällig · {datum}', tr: 'Gecikmiş · {datum}' },
  erledigtVonAm: { de: 'Erledigt von {name} am {datum}', tr: '{datum} tarihinde {name} tamamladı' },
  aufgabeAbhaken: { de: '„{text}“ erledigt', tr: '“{text}” tamamlandı' },
  aufgabeLoeschenFrage: {
    de: 'Die Aufgabe „{text}“ wird für alle gelöscht.',
    tr: '“{text}” görevi herkes için silinecek.',
  },
  hochladenStand: { de: 'Lädt hoch: {n} von {gesamt}', tr: 'Yükleniyor: {n} / {gesamt}' },
  dateiLoeschenFrage: {
    de: '„{name}“ kommt in den Papierkorb und bleibt dort 30 Tage.',
    tr: '“{name}” çöp kutusuna taşınır ve 30 gün orada kalır.',
  },
  ordnerLoeschenFrage: {
    de: '„{name}“ und alle Unterordner werden gelöscht. Die Dateien bleiben 30 Tage im Papierkorb.',
    tr: '“{name}” ve alt klasörleri silinir. Dosyalar 30 gün çöp kutusunda kalır.',
  },
  geloeschtVonAm: { de: 'Gelöscht von {name} am {datum}', tr: '{datum} tarihinde {name} sildi' },
  undWeitere: { de: 'und {n} weitere', tr: 've {n} tane daha' },
  neueNachrichten: { de: '{n} neue Nachrichten', tr: '{n} yeni mesaj' },
  neueNachrichtenEins: { de: '{n} neue Nachricht', tr: '{n} yeni mesaj' },
  ungelesen: { de: '{n} ungelesen', tr: '{n} okunmamış' },
  mitarbeiter: { de: '{n} Mitarbeiter:innen', tr: '{n} çalışan' },
  anzahlTreffer: { de: '{n} Treffer', tr: '{n} sonuç' },
  entfernen: { de: '{text} entfernen', tr: '{text}: kaldır' },
  hoechstensZeichen: { de: 'Höchstens {n} Zeichen', tr: 'En fazla {n} karakter' },
  notizLoeschenFrage: {
    de: 'Die Notiz vom {datum} wird endgültig gelöscht.',
    tr: '{datum} tarihli not kalıcı olarak silinecek.',
  },
  zeitraumVonBis: { de: '{von} bis {bis}', tr: '{von} – {bis}' },
  fremdeNachrichtLoeschenFrage: {
    de: 'Die Nachricht von {name} verschwindet bei allen.',
    tr: '{name} adlı kişinin mesajı herkesten silinir.',
  },
  eintragLoeschenFrage: {
    de: 'Der Eintrag vom {datum} wird endgültig gelöscht.',
    tr: '{datum} tarihli kayıt kalıcı olarak silinecek.',
  },
  dokumentLoeschenFrage: {
    de: '„{name}“ wird endgültig gelöscht.',
    tr: '“{name}” kalıcı olarak silinecek.',
  },
  anhangZurBeratung: {
    de: 'Anhang zur Beratung vom {datum}',
    tr: '{datum} tarihli danışmanlığın eki',
  },
  exportiert: { de: '{n} Einträge exportiert', tr: '{n} kayıt dışa aktarıldı' },
  exportiertEins: { de: '{n} Eintrag exportiert', tr: '{n} kayıt dışa aktarıldı' },
} as const;

export type Sprache = 'de' | 'tr';
export type SatzName = keyof typeof SAETZE;
export type Werte = Record<string, string | number>;

/** Setzt die Werte in den Satz der gewählten Sprache ein. Zahlen vorher formatieren (8.742). */
export const bildeSatz = (name: SatzName, sprache: Sprache, werte: Werte): string =>
  SAETZE[name][sprache].replace(/\{(\w+)\}/g, (_, platzhalter) => String(werte[platzhalter]));
