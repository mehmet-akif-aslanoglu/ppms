/** Größere Orte in Österreich, Wien hat eine eigene Regel. */
const ORTE: Record<string, string> = {
  '2000': 'Stockerau',
  '2100': 'Korneuburg',
  '2130': 'Mistelbach',
  '2230': 'Gänserndorf',
  '2320': 'Schwechat',
  '2331': 'Vösendorf',
  '2340': 'Mödling',
  '2345': 'Brunn am Gebirge',
  '2380': 'Perchtoldsdorf',
  '2460': 'Bruck an der Leitha',
  '2500': 'Baden',
  '2700': 'Wiener Neustadt',
  '3002': 'Purkersdorf',
  '3100': 'St. Pölten',
  '3300': 'Amstetten',
  '3400': 'Klosterneuburg',
  '3430': 'Tulln an der Donau',
  '3500': 'Krems an der Donau',
  '4020': 'Linz',
  '4400': 'Steyr',
  '4600': 'Wels',
  '5020': 'Salzburg',
  '6020': 'Innsbruck',
  '6800': 'Feldkirch',
  '6850': 'Dornbirn',
  '6900': 'Bregenz',
  '7000': 'Eisenstadt',
  '8010': 'Graz',
  '8700': 'Leoben',
  '9020': 'Klagenfurt am Wörthersee',
  '9500': 'Villach',
};

/** Der Ort zu einer österreichischen PLZ oder '', wenn er nicht sicher ist. */
export function ortZurPlz(plz: string): string {
  const ziffern = plz.trim();
  // 1010 bis 1230: die 23 Bezirke.
  if (/^1(0[1-9]|1[0-9]|2[0-3])0$/.test(ziffern)) return 'Wien';
  return ORTE[ziffern] ?? '';
}
