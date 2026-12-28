export const titel = 'Aufgaben';

export const szenen = [
  {
    text: 'Mit den Aufgaben vergesst ihr im Team nichts mehr.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Klick links auf „Aufgaben“. Hier steht, was noch zu erledigen ist.',
    async tun(s) {
      await s.titelbildWeg();
      await s.klick('aside nav a|Aufgaben');
    },
  },
  {
    text: 'Eine neue Aufgabe schreibst du oben hinein und klickst auf „Hinzufügen“. Sie gilt dann für alle.',
    async tun(s) {
      await s.klick('#neue-aufgabe');
      await s.tippe('Druckerpapier bestellen', 75);
      await s.klick('form.neu button|Hinzufügen');
    },
  },
  {
    text: 'Soll sich eine bestimmte Person darum kümmern, klickst du die Aufgabe an.',
    async tun(s) {
      await s.warte(900);
      await s.klick('app-aufgabe-zeile button.text|Druckerpapier');
    },
  },
  {
    text: 'Du wählst, für wen sie ist und bis wann. Du kannst auch ein Mitglied aus der Liste wählen oder eine Notiz schreiben. Dann klickst du auf „Speichern“.',
    async tun(s) {
      await s.waehle('#fuer', 'Defne Duru', 800);
      await s.klick('.cdk-overlay-container app-textfeld|Bis wann >> input');
      await s.tippe('11122026', 100);
      await s.warte(2500);
      await s.klick('.cdk-overlay-container button[type="submit"]');
    },
  },
  {
    text: 'Ist etwas erledigt, setzt du links das Häkchen.',
    async tun(s) {
      await s.warte(600);
      await s.klick('app-aufgabe-zeile|Kaffee >> input[type="checkbox"]');
    },
  },
  {
    text: 'Bei „Meine“ siehst du deine Aufgaben und die für alle. Bei „Erledigt“ siehst du, wer was abgehakt hat.',
    async tun(s) {
      await s.klick('.segment label|Meine');
      await s.warte(2600);
      await s.klick('.segment label|Erledigt');
    },
  },
  {
    text: 'Was heute fällig ist, steht außerdem auf der Übersicht.',
    async tun(s) {
      await s.klick('aside nav a|Übersicht');
      await s.zeige('section|Aufgaben für heute', 1800);
    },
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
