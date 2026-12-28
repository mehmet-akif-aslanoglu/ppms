export const titel = 'Mitglied suchen und Akte ansehen';

export const szenen = [
  {
    text: 'So findest du ein Mitglied, und das steht in der Akte.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Klick links oben auf „Mitglied suchen“. Mit der Tastatur geht es über Steuerung und K.',
    async tun(s) {
      await s.titelbildWeg();
      await s.zeige('aside button.suche', 2600);
      await s.klick('aside button.suche');
    },
  },
  {
    text: 'Suchen kannst du nach Name, Mitgliedsnummer oder Versicherungsnummer, hier kurz SVN. Türkische Sonderzeichen brauchst du dabei nicht.',
    async tun(s) {
      await s.warte(3200);
      await s.tippe('kirsoy', 200);
    },
  },
  {
    text: 'Dann klickst du auf die richtige Person.',
    async tun(s) {
      await s.warte(500);
      await s.klick('#treffer-liste li|Erdal');
    },
  },
  {
    text: 'Das ist die Akte. Ganz oben stehen Mitgliedsnummer, Versicherungsnummer und Geburtsdatum.',
    async tun(s) {
      await s.warte(900);
      await s.zeige('ul.eckdaten', 3200);
    },
  },
  {
    text: 'Bei den Beiträgen siehst du auf einen Blick, welche Jahre bezahlt und welche noch offen sind.',
    tun: (s) => s.zeige('.beitragszeile', 3800),
  },
  {
    text: 'Darunter kannst du umschalten: zwischen Beratungen, Terminen, Zahlungen, Notizen und Dokumenten.',
    async tun(s) {
      await s.klick('.tabs button|Termine');
      await s.warte(700);
      await s.klick('.tabs button|Zahlungen');
      await s.warte(700);
      await s.klick('.tabs button|Dokumente');
    },
  },
  {
    text: 'Bei „Dokumente“ lädst du Unterlagen zu diesem Mitglied hoch. Prüf vorher, ob du in der richtigen Akte bist, denn löschen kannst du ein Dokument nicht.',
    tun: (s) => s.zeige('button|Dokument hochladen', 5000),
  },
  {
    text: 'Nach einem Gespräch klickst du oben auf „Beratung erfassen“. Du wählst Thema und Art und schreibst eine kurze Notiz.',
    async tun(s) {
      await s.klick('button[aria-label="Beratung erfassen"]');
      await s.waehle('#thema', 'Pension', 900);
      await s.klick('#notiz');
      await s.tippe('Unterlagen sind vollständig', 45);
    },
  },
  {
    text: 'Achte auch auf den Status. Er lässt sich nach dem Speichern nicht mehr ändern.',
    async tun(s) {
      await s.klick('.cdk-overlay-container .segment label|Abgeschlossen');
      await s.zeige('.cdk-overlay-container .segment', 2200);
      await s.klick('.cdk-overlay-container button[type="submit"]');
    },
  },
  {
    text: 'Hat sich die Adresse oder die Telefonnummer geändert? Dann klickst du bei den Stammdaten auf „Bearbeiten“.',
    async tun(s) {
      await s.warte(900);
      await s.zeige('section.stammdaten button', 3500);
    },
  },
  {
    text: 'Steht in einer Akte „Daten prüfen“, vergleichst du Name und Geburtsdatum mit der Person und klickst auf „Prüfen“.',
    tun: (s) => s.zeige('ul.eckdaten', 4500),
  },
  {
    text: 'Die ganze Liste findest du links unter „Mitglieder“. Auch dort kannst du suchen.',
    async tun(s) {
      await s.klick('aside nav a|Mitglieder');
      await s.zeige('form.filter', 2400);
    },
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
