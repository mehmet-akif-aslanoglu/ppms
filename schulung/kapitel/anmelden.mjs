export const titel = 'Anmelden und Übersicht';
export const start = 'login';

export const szenen = [
  {
    text: 'So meldest du dich an und findest dich auf der Übersicht zurecht.',
    async tun(s) {
      await s.titelbild();
      // Nur in der Demo ausgefüllt, bei der echten Anmeldung sind die Felder leer.
      await s.leere('form input');
      await s.js(`document.querySelector('form p.klein').style.visibility = 'hidden'`);
    },
  },
  {
    text: 'Gib deinen Benutzernamen und dein Passwort ein. Danach klickst du auf „Anmelden“.',
    async tun(s) {
      await s.titelbildWeg();
      await s.klick('input[autocomplete="username"]');
      await s.tippe('defne.duru', 90);
      await s.klick('input[autocomplete="current-password"]');
      await s.tippe('demo1234', 90);
    },
  },
  {
    text: 'Manchmal verlangt die Seite noch einen Code. Du bekommst ihn per E-Mail. Gib die sechs Ziffern ein und klick noch einmal auf „Anmelden“.',
    async tun(s) {
      await s.warte(7000);
      await s.klick('button[type="submit"]');
    },
  },
  {
    text: 'Das ist die Übersicht. Hier siehst du, was heute wichtig ist: links die Termine, rechts die Aufgaben.',
    async tun(s) {
      await s.warte(2600);
      await s.zeige('section.heute h2', 1500);
      await s.zeige('app-aufgaben-heute h2', 1500);
    },
  },
  {
    text: 'Der nächste Termin ist farbig hervorgehoben. Ein Termin, der dir zugeteilt ist, ist gelb.',
    async tun(s) {
      await s.zeige('.termin.naechster', 1900);
      await s.zeige('.termin.eigener', 2000);
    },
  },
  {
    text: 'Weiter unten stehen die nächsten freien Zeiten. Klickst du auf eine davon, öffnet sich gleich ein neuer Termin.',
    tun: (s) => s.zeige('section.karte|Nächste freie Zeiten', 4500),
  },
  {
    text: 'Links ist das Menü. Von dort kommst du in alle Bereiche.',
    tun: (s) => s.zeige('aside nav', 2600),
  },
  {
    text: 'Darunter wechselst du die Sprache und stellst Farbe und Schrift ein. Ganz unten, neben deinem Namen, meldest du dich ab.',
    async tun(s) {
      await s.zeige('aside app-sprachumschalter', 1400);
      await s.zeige('aside button[aria-label="Darstellung"]', 1400);
      await s.zeige('aside button[aria-label="Abmelden"]', 1400);
    },
  },
  {
    text: 'Melde dich bitte immer ab, wenn du vom Computer weggehst.',
    tun: (s) => s.zeige('aside button[aria-label="Abmelden"]', 2200),
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
