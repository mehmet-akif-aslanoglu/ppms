export const titel = 'Beitrag kassieren';

export const szenen = [
  {
    text: 'So trägst du ein, dass ein Mitglied den Beitrag bezahlt hat.',
    tun: (s) => s.titelbild(),
  },
  {
    text: 'Zuerst öffnest du die Akte. Wir suchen nach Esra.',
    async tun(s) {
      await s.titelbildWeg();
      await s.klick('aside button.suche');
      await s.tippe('Esra', 170);
      await s.warte(700);
      await s.klick('#treffer-liste li|Esra');
    },
  },
  {
    text: 'Bei den Beiträgen siehst du, dass ein Jahr noch offen ist.',
    async tun(s) {
      await s.warte(500);
      await s.zeige('.beitragszeile', 2200);
    },
  },
  {
    text: 'Klick oben auf „Zahlung erfassen“.',
    async tun(s) {
      await s.klick('button[aria-label="Zahlung erfassen"]');
    },
  },
  {
    text: 'Das offene Jahr und der Betrag sind schon ausgefüllt. Sind mehrere Jahre offen, steht hier das älteste. Prüf also, ob das Jahr stimmt.',
    async tun(s) {
      await s.zeige('.cdk-overlay-container #jahr', 6000);
      await s.zeige('.cdk-overlay-container app-textfeld|Betrag', 1700);
    },
  },
  {
    text: 'Zahlt jemand nur einen Teil, trägst du den kleineren Betrag ein. Das Jahr gilt dann als teilweise bezahlt, bis der Rest da ist.',
    tun: (s) => s.zeige('.cdk-overlay-container app-textfeld|Betrag', 5000),
  },
  {
    text: 'Jetzt wählst du noch, ob bar, mit Bankomatkarte oder per Überweisung bezahlt wurde, und speicherst.',
    async tun(s) {
      await s.warte(1200);
      await s.klick('.cdk-overlay-container .segment label|Bankomatkarte');
      await s.warte(1700);
      await s.klick('.cdk-overlay-container button[type="submit"]');
    },
  },
  {
    text: 'Das Jahr ist jetzt bezahlt. Alle Zahlungen stehen weiter unten bei „Zahlungen“.',
    async tun(s) {
      await s.zeige('.beitragszeile', 1700);
      await s.klick('.tabs button|Zahlungen');
    },
  },
  {
    text: 'Gut zu wissen: Wer im Dezember den Beitrag für das laufende Jahr ganz bezahlt, ist damit auch im nächsten Jahr Mitglied.',
    async tun(s) {
      await s.zeige('#tab-inhalt tbody tr', 3500);
    },
  },
  { text: 'Das war schon alles.', tun: (s) => s.titelbild() },
];
