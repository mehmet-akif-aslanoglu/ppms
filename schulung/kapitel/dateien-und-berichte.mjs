export const titel = 'Dateien und Berichte';

export const szenen = [
  {
    text: 'Hier findest du Formulare und Vorlagen, und so liest du die Berichte.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Klick links auf „Dateien“. Hier liegen allgemeine Unterlagen in Ordnern, zum Beispiel leere Formulare.',
    async tun(s) {
      await s.titelbildWeg();
      await s.klick('aside nav a|Dateien');
      await s.warte(900);
      await s.zeige('ul.liste', 2200);
    },
  },
  {
    text: 'Unterlagen von Mitgliedern gehören nicht hierher, sondern immer in die Akte.',
    tun: (s) => s.zeige('.seite > p.klein', 3200),
  },
  {
    text: 'Einen Ordner öffnest du mit einem Klick. Oder du suchst gleich in allen Ordnern.',
    async tun(s) {
      await s.klick('ul.liste a|Formulare');
      await s.warte(900);
      await s.klick('#datei-suche');
      await s.tippe('antrag', 140);
    },
  },
  {
    text: 'Mit „Hochladen“ legst du eine Datei in den Ordner, der gerade offen ist. Gelöschte Dateien bleiben dreißig Tage im Papierkorb.',
    async tun(s) {
      await s.zeige('.seitenknoepfe button|Hochladen', 1900);
      await s.zeige('.seitenknoepfe button|Papierkorb', 2200);
    },
  },
  {
    text: 'Bei „Berichte“ siehst du, wie viel in diesem Jahr beraten wurde und zu welchen Themen.',
    async tun(s) {
      await s.klick('aside nav a|Berichte');
      await s.warte(700);
      await s.zeige('section.karte|Wer berät was', 2600);
    },
  },
  {
    text: 'Weiter unten stehen die Beiträge und Anmeldungen nach Zeitraum.',
    tun: (s) => s.zeige('section.karte|Zeiträume', 2800),
  },
  {
    text: 'Listen zum Herunterladen gibt es ganz unten. Sie sind nur für Admins sichtbar.',
    tun: (s) => s.zeige('section.karte|Als CSV exportieren', 3000),
  },
  {
    text: 'Das war schon alles. Viel Erfolg bei der Arbeit!',
    tun: (s) => s.titelbild(),
  },
];
