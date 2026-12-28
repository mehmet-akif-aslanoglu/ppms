export const titel = 'Dienstplan und Sperren';

export const szenen = [
  {
    text: 'So trägst du ein, wer wann da ist und wann es keine Termine gibt.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Klick links auf „Dienstplan“. Du siehst eine Woche. Ein Häkchen heißt: Diese Person ist an dem Tag da.',
    async tun(s) {
      await s.titelbildWeg();
      await s.klick('aside nav a|Dienstplan');
      await s.warte(700);
      await s.zeige('section.tag[aria-label*="12."] .schalter[aria-pressed="true"]', 2200);
    },
  },
  {
    text: 'Mit dem Pfeil kommst du in die nächste Woche. Mit einem Klick setzt du ein Häkchen oder nimmst es wieder weg.',
    async tun(s) {
      await s.klick('.blaettern button[aria-label="Weiter"]');
      await s.warte(900);
      await s.klick('section.tag:nth-of-type(2) .schalter[aria-pressed]');
      await s.warte(900);
      await s.klick('section.tag:nth-of-type(2) .schalter[aria-pressed]');
    },
  },
  {
    text: 'Sind alle da, geht es schneller mit „Alle da“.',
    tun: (s) => s.klick('section.tag:nth-of-type(4) button|Alle da'),
  },
  {
    text: 'Unter den Häkchen wählst du, wer an der Rezeption sitzt. Diese Person berät an dem Tag nicht.',
    tun: (s) => s.waehle('section.tag:nth-of-type(4) select', 'Selin Arıkol', 1300),
  },
  {
    text: 'Hast du dich vertan, klickst du auf „Eintrag löschen“. Dann ist der Tag wieder ungeplant.',
    tun: (s) => s.zeige('section.tag:nth-of-type(4) button|Eintrag löschen', 3200),
  },
  {
    text: 'Ganz wichtig: Deine Änderungen gelten erst, wenn du unten auf „Änderungen speichern“ klickst.',
    async tun(s) {
      await s.zeige('.speicherleiste button|Änderungen speichern', 2600);
      await s.klick('.speicherleiste button|Änderungen speichern');
    },
  },
  {
    text: 'Gibt es an einem Tag keine Termine, zum Beispiel an einem Feiertag, klickst du oben auf „Sperre anlegen“.',
    async tun(s) {
      await s.warte(2200);
      await s.klick('button|Sperre anlegen');
    },
  },
  {
    text: 'Du wählst den Grund und das Datum. Eine Sperre kann den ganzen Tag gelten oder nur einige Stunden.',
    async tun(s) {
      await s.waehle('#grund', 'Keine Termine', 900);
      await s.klick('.cdk-overlay-container app-textfeld|Von >> input', { alles: true });
      await s.tippe('18122026', 90);
      await s.zeige('.cdk-overlay-container .segment', 1200);
    },
  },
  {
    text: 'Nach dem Speichern steht die Sperre auch im Kalender. In dieser Zeit ist nichts mehr frei.',
    async tun(s) {
      await s.klick('.cdk-overlay-container button[type="submit"]');
      await s.warte(800);
      await s.zeige('section.tag:nth-of-type(4)', 1800);
    },
  },
  {
    text: 'Termine, die schon eingetragen waren, bleiben aber stehen. Ruf diese Personen bitte an und mach einen neuen Termin aus.',
    tun: async () => {},
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
