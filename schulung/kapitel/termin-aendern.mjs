export const titel = 'Termin ändern oder absagen';

export const szenen = [
  {
    text: 'So findest du dich im Kalender zurecht, änderst einen Termin oder sagst ihn ab.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Klick links auf „Kalender“. Du siehst den heutigen Tag. Alle Termine stehen in der Spalte „Allgemein“. Termine für eine bestimmte Person stehen daneben noch einmal.',
    async tun(s) {
      await s.titelbildWeg();
      await s.klick('aside nav a|Kalender');
    },
  },
  {
    text: 'Oben wechselst du zwischen Tag, Woche, Monat und Liste. Mit den Pfeilen blätterst du vor und zurück.',
    async tun(s) {
      await s.klick('.steuerung .segment label|Woche');
      await s.warte(1100);
      await s.klick('.steuerung .segment label|Tag');
      await s.zeige('.blaettern', 1500);
    },
  },
  {
    text: 'Möchte jemand einen anderen Termin, klickst du den Termin an. Wir nehmen den von Ebru um zwölf Uhr.',
    async tun(s) {
      await s.zeige('button.termin|Ebru', 2400);
      await s.klick('button.termin|Ebru');
    },
  },
  {
    text: 'Es öffnet sich dasselbe Fenster wie beim Eintragen. Du änderst das Datum oder die Uhrzeit und speicherst.',
    async tun(s) {
      await s.warte(1500);
      await s.klick('.cdk-overlay-container input[placeholder="TT.MM.JJJJ"]', { alles: true });
      await s.tippe('11122026', 110);
      await s.waehle('#von', '11:00', 700);
      await s.klick('.cdk-overlay-container button[type="submit"]');
    },
  },
  {
    text: 'Zum Absagen klickst du den Termin ebenfalls an, hier den von Esra. Unter der Notiz steht „Termin absagen“.',
    async tun(s) {
      await s.warte(700);
      await s.klick('button.termin|Esra');
      await s.warte(700);
      await s.zeige('.cdk-overlay-container button.absagen', 1300);
      await s.klick('.cdk-overlay-container button.absagen');
    },
  },
  {
    text: 'Das Programm fragt nach. Klick noch einmal auf „Termin absagen“. Erst dann ist die Zeit wieder frei.',
    async tun(s) {
      await s.warte(2200);
      await s.klick('.cdk-overlay-container button|Termin absagen');
    },
  },
  {
    text: 'Wichtig: Die Person bekommt davon keine Nachricht. Ruf sie also bitte an.',
    tun: async () => {},
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
