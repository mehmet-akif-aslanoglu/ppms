/** Zu jedem Satz gehört, was währenddessen am Bildschirm passiert. */
const FELD = {
  name: 'app-textfeld input[maxlength="200"]',
  telefon: 'app-textfeld input[maxlength="100"]',
  datum: 'app-textfeld input[placeholder="TT.MM.JJJJ"]',
};

export const titel = 'Einen Termin eintragen';

export const szenen = [
  {
    text: 'So trägst du einen Termin ein.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Der Knopf „Neuer Termin“ steht auf jeder Seite oben rechts. Klick darauf.',
    async tun(s) {
      await s.titelbildWeg();
      await s.zeige('button[aria-label="Neuer Termin"]', 2600);
      await s.klick('button[aria-label="Neuer Termin"]');
    },
  },
  {
    text: 'Zuerst kommt der Name. Ist die Person kein Mitglied, trägst du nur den Namen und am besten auch die Telefonnummer ein.',
    async tun(s) {
      await s.zeige(FELD.name, 3600);
      await s.zeige(FELD.telefon, 2600);
    },
  },
  {
    text: 'Volkan Akdal ist schon Mitglied. Ein paar Buchstaben genügen, dann klickst du in der Liste auf den Namen.',
    async tun(s) {
      await s.klick(FELD.name);
      await s.tippe('Volkan');
      await s.warte(1500);
      await s.klick('ul[aria-label="Mitglieder"] button');
    },
  },
  {
    text: 'Als Nächstes wählst du die Leistung, hier Familienbeihilfe. Die Dauer stellt sich dabei von selbst ein.',
    async tun(s) {
      await s.waehle('#leistung', 'Familienbeihilfe');
      await s.zeige('#dauer', 2200);
    },
  },
  {
    text: 'Daneben bleibt normalerweise „Allgemein“ stehen. Eine bestimmte Person wählst du nur, wenn das gewünscht ist.',
    tun: (s) => s.zeige('#berater', 4500),
  },
  {
    text: 'Dann das Datum. Wir nehmen den fünfzehnten Dezember. Die Punkte setzt das Feld selbst.',
    async tun(s) {
      await s.klick(FELD.datum, { alles: true });
      await s.warte(700);
      await s.tippe('15122026', 170);
    },
  },
  {
    text: 'Bei „Freie Zeiten“ siehst du nur, was noch frei ist. Ganz oben stehen die Zeiten in der Öffnungszeit. Wir nehmen zehn Uhr.',
    tun: (s) => s.waehle('#von', '10:00', 4200),
  },
  {
    text: 'Zum Schluss klickst du auf „Speichern“. Unten erscheint kurz eine Bestätigung.',
    async tun(s) {
      await s.warte(900);
      await s.klick('.cdk-overlay-container button[type="submit"]');
    },
  },
  {
    text: 'Den Termin findest du jetzt im Kalender. Klickst du ihn an, kannst du ihn ändern oder absagen.',
    async tun(s) {
      await s.klick('aside a[href$="kalender"]');
      await s.warte(500);
      await s.klick('.steuerung .segment label:nth-of-type(2)');
      await s.klick('.blaettern button[aria-label="Weiter"]');
      await s.warte(300);
      await s.zeige('button.termin[title*="Volkan Akdal"]', 2500);
    },
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
