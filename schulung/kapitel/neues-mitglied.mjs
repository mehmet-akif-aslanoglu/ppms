export const titel = 'Neues Mitglied anlegen';

const feld = (label) => `app-textfeld|${label}`;

export const szenen = [
  {
    text: 'So legst du ein neues Mitglied an und druckst den Antrag.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Such zuerst, ob es die Person schon gibt. Wer früher schon Mitglied war, wird nicht noch einmal angelegt.',
    async tun(s) {
      await s.titelbildWeg();
      await s.zeige('aside button.suche', 4500);
    },
  },
  {
    text: 'Klick oben rechts auf „Neues Mitglied“. Es geht in drei Schritten: Stammdaten, Zahlung und Mitgliedsantrag.',
    async tun(s) {
      await s.zeige('app-kopfleiste a|Neues Mitglied', 1200);
      await s.verstecke('app-neues-mitglied');
      await s.klick('app-kopfleiste a|Neues Mitglied');
      // Nur in der Demo ausgefüllt, sonst ist das Formular leer.
      await s.leere('form app-textfeld input, .kontakt input');
      await s.verstecke('');
      await s.zeige('ol.schritte', 1800);
    },
  },
  {
    text: 'Felder mit einem Stern musst du ausfüllen. Das sind Vorname, Nachname und Geburtsdatum.',
    async tun(s) {
      await s.klick(`${feld('Vorname')} >> input`);
      await s.tippe('Test', 90);
      await s.klick(`${feld('Nachname')} >> input`);
      await s.tippe('Muster', 90);
      await s.klick(`${feld('Geburtsdatum')} >> input`);
      await s.tippe('01011980', 90);
    },
  },
  {
    text: 'Achte auf das Geschlecht: „weiblich“ ist schon ausgewählt. Bei einem Mann musst du es ändern.',
    async tun(s) {
      await s.zeige('form .segment', 2400);
      await s.klick('form .segment label|männlich');
    },
  },
  {
    text: 'Dann kommt die Versicherungsnummer, hier kurz SVN. Passt sie nicht zum Geburtsdatum oder ist sie vertippt, erscheint ein Hinweis.',
    async tun(s) {
      await s.klick(`${feld('SVN')} >> input`);
      await s.tippe('1237010180', 130);
      await s.warte(1200);
    },
  },
  {
    text: 'Bei der Adresse trägst du die Postleitzahl ein. Den Ort ergänzt das Programm meistens selbst.',
    async tun(s) {
      await s.klick(`${feld('Straße')} >> input`);
      await s.tippe('Musterstraße 1', 60);
      await s.klick(`${feld('PLZ')} >> input`);
      await s.tippe('1100', 170);
      await s.zeige(feld('Ort'), 900);
    },
  },
  {
    text: 'Wichtig ist auch eine Telefonnummer, damit wir das Mitglied erreichen.',
    async tun(s) {
      await s.klick('.kontakt input');
      await s.tippe('+43 660 000 00 00', 70);
    },
  },
  {
    text: 'Weiter unten wählst du, wie die Person von uns erfahren hat. Auch hier ist schon etwas eingestellt, also bitte nachfragen. Danach klickst du auf „Weiter“.',
    async tun(s) {
      await s.waehle('select[aria-labelledby="quelle"]', 'Freundeskreis', 2600);
      await s.warte(2200);
      await s.klick('form footer button[type="submit"]');
    },
  },
  {
    text: 'Im zweiten Schritt geht es um den Mitgliedsbeitrag. Der Betrag steht schon da. Du wählst nur noch, wie bezahlt wird.',
    async tun(s) {
      await s.warte(2600);
      await s.zeige(feld('Betrag'), 1400);
      await s.klick('form .segment label|Bankomatkarte');
    },
  },
  {
    text: 'Zahlt die Person erst später, setzt du das Häkchen bei „Zahlt später“. Dann bleibt das Jahr offen.',
    tun: (s) => s.zeige('label.haken', 3200),
  },
  {
    text: 'Mit „Mitglied anlegen“ wird gespeichert. Erst jetzt bekommt das Mitglied seine Nummer.',
    async tun(s) {
      await s.warte(600);
      await s.klick('form footer button|Mitglied anlegen');
    },
  },
  {
    text: 'Im dritten Schritt druckst du den Antrag und lässt ihn unterschreiben. Rechts siehst du, wie das Blatt aussieht.',
    async tun(s) {
      await s.zeige('button.drucken', 2600);
      await s.zeige('.vorschau-kopf', 1800);
    },
  },
  {
    text: 'Ist der Antrag unterschrieben, setzt du das Häkchen. Dann scannst oder fotografierst du ihn und lädst ihn hier hoch. Das geht auch später in der Akte.',
    async tun(s) {
      await s.klick('label.haken|Antrag ist unterschrieben');
      await s.warte(1400);
      await s.zeige('.ablage', 4500);
    },
  },
  {
    text: 'Zum Schluss klickst du auf „Fertig“ und bist in der neuen Akte.',
    async tun(s) {
      await s.warte(700);
      await s.klick('form footer button|Fertig');
    },
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
