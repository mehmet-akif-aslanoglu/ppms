/**
 * Ganze Sätze mit Platzhaltern. Sätze mit Zahlen oder Datum nie aus einzelnen Wörtern zusammensetzen,
 * weil die Wortstellung im Türkischen anders ist.
 */
export const SAETZE = {
  begruessung: { de: 'Hallo {name}, schön, dass du da bist', tr: 'Merhaba {name}, hoş geldin' },
  stand: { de: '{monat} {jahr} · Stand {datum}', tr: '{monat} {jahr} · {datum} itibarıyla' },
  plusImMonat: { de: '+{n} im {monat}', tr: '{monat} ayında +{n}' },
  prozentVs: { de: '{prozent} vs {jahr}', tr: '{jahr} yılına göre {prozent}' },
  wenigerAls: { de: '{n} weniger als {jahr}', tr: '{jahr} yılına göre {n} daha az' },
  mehrAls: { de: '{n} mehr als {jahr}', tr: '{jahr} yılına göre {n} daha fazla' },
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
    de: '{name} wird mit allen Beratungen, Zahlungen und Notizen gelöscht. Das lässt sich nicht rückgängig machen.',
    tr: '{name}, tüm danışmanlık, ödeme ve not kayıtlarıyla birlikte silinecek. Bu işlem geri alınamaz.',
  },
  nichtNach: {
    de: 'Das Datum darf nicht nach dem {datum} liegen',
    tr: 'Tarih {datum} tarihinden sonra olamaz',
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
