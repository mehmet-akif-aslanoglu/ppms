export const titel = 'Nachrichten im Team';

export const szenen = [
  {
    text: 'So schreibt ihr euch im Team. Mitglieder können diese Nachrichten nicht sehen.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Klick links auf „Nachrichten“. Die Zahl zeigt dir, wie viele neue es gibt.',
    async tun(s) {
      await s.titelbildWeg();
      await s.zeige('aside nav a|Nachrichten', 2300);
      await s.klick('aside nav a|Nachrichten');
    },
  },
  {
    text: 'Links stehen die Unterhaltungen: mit allen, in einer Gruppe oder mit einer einzelnen Person.',
    tun: (s) => s.zeige('nav.liste', 4000),
  },
  {
    text: 'Du klickst eine an und schreibst unten deine Nachricht.',
    async tun(s) {
      await s.klick('button.unterhaltung|Pension');
      await s.klick('app-schreibfeld .eingabe');
      await s.tippe('Bitte noch ansehen: ', 60);
    },
  },
  {
    text: 'Praktisch ist der Knopf mit dem Kalender. Damit wählst du einen Termin aus der Liste, den die anderen gleich anklicken können.',
    async tun(s) {
      await s.zeige('app-schreibfeld button[aria-label="Termin einfügen"]', 1800);
      await s.klick('app-schreibfeld button[aria-label="Termin einfügen"]');
      await s.warte(1100);
      await s.klick('.auswahl li');
    },
  },
  {
    text: 'Mit dem Knopf daneben geht dasselbe für ein Mitglied. Dann klickst du rechts auf den Papierflieger, das heißt „Senden“.',
    async tun(s) {
      await s.zeige('app-schreibfeld button[aria-label="Mitglied einfügen"]', 2300);
      await s.klick('app-schreibfeld button[aria-label="Senden"]');
    },
  },
  {
    text: 'Eine eigene Nachricht kannst du wieder löschen. Sie verschwindet dann für alle.',
    tun: (s) => s.zeige('li.nachricht.eigene:last-child button.loeschen', 3000),
  },
  {
    text: 'Mit „Neue Unterhaltung“ schreibst du jemandem zum ersten Mal oder legst eine Gruppe an.',
    tun: (s) => s.zeige('button|Neue Unterhaltung', 3500),
  },
  {
    text: 'Nachrichten werden nach einem Jahr gelöscht. Wichtiges zu einem Mitglied gehört deshalb in die Akte.',
    tun: async () => {},
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
