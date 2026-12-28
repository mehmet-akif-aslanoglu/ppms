/**
 * Ganze Sätze mit Platzhaltern. Sätze mit Zahlen oder Datum nie aus einzelnen Wörtern zusammensetzen,
 * weil die Wortstellung im Türkischen anders ist.
 */
export const SAETZE = {
  begruessung: { de: 'Hallo {name}, schön, dass du da bist', tr: 'Merhaba {name}, hoş geldiniz' },
  stand: { de: '{monat} {jahr} · Stand {datum}', tr: '{monat} {jahr} · {datum} itibarıyla' },
  plusImMonat: { de: '+{n} im {monat}', tr: '{monat} ayında +{n}' },
  ohneVergleich: { de: 'Bis {datum} noch nichts', tr: '{datum} tarihine kadar kayıt yok' },
  bezogenAuf: { de: 'Bezogen auf {n} Mitglieder mit Angabe', tr: 'Yanıt veren {n} üyeye göre' },
  bezogenAufEins: { de: 'Bezogen auf {n} Mitglied mit Angabe', tr: 'Yanıt veren {n} üyeye göre' },
  keineBeratungen: {
    de: '{jahr} noch keine Beratungen',
    tr: '{jahr} yılında henüz danışmanlık yok',
  },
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
  jahreBezahlt: { de: '{n} von {gesamt} Jahren bezahlt', tr: 'Ödenen yıl: {n} / {gesamt}' },
  jahreBezahltEins: { de: '{n} von {gesamt} Jahr bezahlt', tr: 'Ödenen yıl: {n} / {gesamt}' },
  nichtErschienen: {
    de: '{n}-mal in den letzten 12 Monaten nicht zum Termin erschienen',
    tr: 'Son 12 ayda {n} kez randevuya gelmedi',
  },
  terminZahlen: {
    de: 'Gesamt: {gesamt} · Erschienen: {da} · Nicht erschienen: {nicht} · Abgesagt: {abgesagt}',
    tr: 'Toplam: {gesamt} · Geldi: {da} · Gelmedi: {nicht} · İptal edildi: {abgesagt}',
  },
  aufgehoben: {
    de: 'aufgehoben am {datum} von {name}',
    tr: '{datum} tarihinde kaldırıldı ({name})',
  },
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
  codeGeschickt: {
    de: 'Wir haben einen Code an {an} geschickt',
    tr: '{an} adresine bir kod gönderdik',
  },
  anzahlBeratungen: {
    de: '{n} von {gesamt} Beratungen',
    tr: 'Toplam {gesamt} danışmanlıktan {n} tanesi',
  },
  seiteVon: { de: 'Seite {n} von {gesamt}', tr: 'Sayfa {n} / {gesamt}' },
  nochOffen: { de: 'noch {betrag} offen', tr: '{betrag} açık' },
  dezemberNachBeratung: {
    de: '{jahr} gab es schon eine Beratung. Der Beitrag gilt deshalb nur für {jahr}, {naechstes} ist extra zu zahlen.',
    tr: '{jahr} yılında daha önce danışmanlık alındı. Bu yüzden aidat yalnızca {jahr} için geçerli, {naechstes} ayrıca ödenmeli.',
  },
  allesBezahltBis: {
    de: 'Bis {jahr} ist alles bezahlt. Der Beitrag für {naechstes} steht noch nicht fest.',
    tr: '{jahr} sonuna kadar her şey ödendi. {naechstes} aidatı henüz belli değil.',
  },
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
  sortiertAuf: { de: 'Sortiert nach {feld}, aufsteigend', tr: 'Sıralama: {feld}, artan' },
  sortiertAb: { de: 'Sortiert nach {feld}, absteigend', tr: 'Sıralama: {feld}, azalan' },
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
  exportiert: { de: '{n} Einträge exportiert', tr: '{n} kayıt dışa aktarıldı' },
  exportiertEins: { de: '{n} Eintrag exportiert', tr: '{n} kayıt dışa aktarıldı' },
  terminGespeichert: {
    de: 'Gespeichert: {tag}, {zeit} · {name}',
    tr: 'Kaydedildi: {tag}, {zeit} · {name}',
  },
  zeitVollNaechste: {
    de: '{zeit} ist schon voll. Nächste freie Zeit: {naechste}',
    tr: '{zeit} dolu. Sonraki boş saat: {naechste}',
  },
  zeitVoll: { de: '{zeit} ist schon voll.', tr: '{zeit} dolu.' },
  tagGeschlossen: { de: '{tag}, geschlossen', tr: '{tag}, kapalı' },
  tagGesperrt: {
    de: '{grund}: An diesem Tag sind keine Termine möglich',
    tr: '{grund}: Bu gün randevu verilmiyor',
  },
  zahlungNochOffen: {
    de: '{betrag} für {jahr} gespeichert, noch {offen} offen',
    tr: '{jahr} için {betrag} kaydedildi, {offen} daha ödenecek',
  },
  zahlungAllesDa: {
    de: '{betrag} gespeichert, {jahr} ist bezahlt',
    tr: '{betrag} kaydedildi, {jahr} ödendi',
  },
  schonEingetragen: { de: '{n} schon eingetragen', tr: '{n} kayıt girildi' },
  angabenPruefen: { de: 'Noch {n} Angaben prüfen', tr: '{n} alan daha kontrol edilmeli' },
  angabenPruefenEins: { de: 'Noch {n} Angabe prüfen', tr: '{n} alan daha kontrol edilmeli' },
  verschobenNach: { de: 'Verschoben nach „{ordner}“', tr: '“{ordner}” klasörüne taşındı' },
  dateienHochgeladen: { de: '{n} Dateien hochgeladen', tr: '{n} dosya yüklendi' },
  dateienHochgeladenEins: { de: '{n} Datei hochgeladen', tr: '{n} dosya yüklendi' },
  entwurf: { de: 'Entwurf: {text}', tr: 'Taslak: {text}' },
  sperreMitTerminen: {
    de: 'In dieser Zeit stehen schon {n} Termine. Sie bleiben bestehen.',
    tr: 'Bu sürede zaten {n} randevu var. Bunlar silinmez.',
  },
  tageOffen: { de: 'Nicht gespeichert: {tage}', tr: 'Kaydedilmedi: {tage}' },
  vieleTageOffen: { de: 'Nicht gespeichert: {n} Tage', tr: 'Kaydedilmedi: {n} gün' },
  verlassenFrage: {
    de: 'Änderungen an {n} Tagen sind noch nicht gespeichert.',
    tr: '{n} gündeki değişiklikler henüz kaydedilmedi.',
  },
  prozentMehr: {
    de: '{prozent} mehr als am {datum}',
    tr: '{datum} gününden {prozent} fazla',
  },
  prozentWeniger: {
    de: '{prozent} weniger als am {datum}',
    tr: '{datum} gününden {prozent} az',
  },
  gleichViel: { de: 'Gleich viel wie am {datum}', tr: '{datum} tarihiyle aynı' },
} as const;

export type Sprache = 'de' | 'tr';
export type SatzName = keyof typeof SAETZE;
export type Werte = Record<string, string | number>;

/** Setzt die Werte in den Satz der gewählten Sprache ein. Zahlen vorher formatieren (8.742). */
export const bildeSatz = (name: SatzName, sprache: Sprache, werte: Werte): string =>
  SAETZE[name][sprache].replace(/\{(\w+)\}/g, (_, platzhalter) => String(werte[platzhalter]));
