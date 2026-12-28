/** Schreibt fertige Bild- und Tonspuren als MP4, auch mehrere Aufnahmen hintereinander. */
import { readFileSync, writeFileSync } from 'node:fs';

const RATE = 48000;
const JE_BILD = RATE / 30;
const JE_TON = 1024;

/** Liest, was schnitt.html geschickt hat. Mit `bis` in Sekunden bleibt das Ende weg. */
export function liesSpuren(datei, bis = Infinity) {
  const b = readFileSync(datei);
  const ende = 4 + b.readUInt32LE(0);
  const { spuren, angaben } = JSON.parse(b.subarray(4, ende));
  let stelle = ende;
  const hole = (liste) =>
    liste.map(([laenge, key]) => ({ d: b.subarray(stelle, (stelle += laenge)), key }));
  // Der Kodierer schickt beim Ton am Anfang oder Ende manchmal ein Stück mehr.
  const ton = hole(spuren.ton);
  const bild = hole(spuren.bild);
  const bilder = bild.slice(0, Math.min(bild.length, Math.floor(bis * 30)));
  const toene = ton.slice(0, Math.min(ton.length, Math.ceil((bilder.length * JE_BILD) / JE_TON)));
  return { bilder, toene, angaben };
}

const u8 = (...n) => Buffer.from(n);
const u16 = (...n) => Buffer.concat(n.map((x) => Buffer.from([(x >> 8) & 255, x & 255])));
const u32 = (...n) => {
  const b = Buffer.alloc(n.length * 4);
  n.forEach((x, i) => b.writeUInt32BE(x, i * 4));
  return b;
};
const kasten = (art, ...inhalt) => {
  const d = Buffer.concat(inhalt);
  return Buffer.concat([u32(d.length + 8), Buffer.from(art, 'latin1'), d]);
};
const voll = (art, flags, ...inhalt) => kasten(art, u32(flags), ...inhalt);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** `aufnahmen` kommen aus liesSpuren(), `kapitel` sind ihre Titel für die Kapitelmarken. */
export function schreibeMp4(ziel, aufnahmen, kapitel = []) {
  const { angaben } = aufnahmen[0];
  for (const a of aufnahmen) {
    if (JSON.stringify(a.angaben) !== JSON.stringify(angaben)) {
      throw new Error('Die Aufnahmen sind verschieden kodiert, bitte alle neu erstellen');
    }
  }
  const bild = { stuecke: [], dauern: [] };
  const ton = { stuecke: [], dauern: [] };
  const anfaenge = [];
  let zeit = 0;
  for (const { bilder, toene } of aufnahmen) {
    anfaenge.push(zeit);
    const lang = toene.length * JE_TON;
    bild.stuecke.push(...bilder);
    // Das letzte Bild steht so lange, bis auch der Ton aus ist. So bleibt beides gleichauf.
    bild.dauern.push(
      ...bilder.map((_, i) =>
        i < bilder.length - 1 ? JE_BILD : lang - (bilder.length - 1) * JE_BILD,
      ),
    );
    ton.stuecke.push(...toene);
    ton.dauern.push(...toene.map(() => JE_TON));
    zeit += lang;
  }

  // Bild und Ton wechseln sich etwa jede Sekunde ab, damit das Abspielen nicht springen muss.
  const pakete = [];
  const stand = { bild: { i: 0, t: 0 }, ton: { i: 0, t: 0 } };
  for (
    let grenze = RATE;
    stand.bild.i < bild.stuecke.length || stand.ton.i < ton.stuecke.length;
    grenze += RATE
  ) {
    for (const [name, spur] of [
      ['bild', bild],
      ['ton', ton],
    ]) {
      const s = stand[name];
      const ab = s.i;
      while (s.i < spur.stuecke.length && s.t < grenze) s.t += spur.dauern[s.i++];
      if (s.i > ab) pakete.push({ name, stuecke: spur.stuecke.slice(ab, s.i) });
    }
  }

  const tabelle = (name, spur, beschreibung, basis) => {
    const stts = [];
    for (const d of spur.dauern) {
      if (stts.at(-1)?.[1] === d) stts.at(-1)[0]++;
      else stts.push([1, d]);
    }
    const eigene = [];
    let stelle = basis;
    for (const p of pakete) {
      if (p.name === name) eigene.push({ stelle, n: p.stuecke.length });
      stelle += p.stuecke.reduce((s, x) => s + x.d.length, 0);
    }
    const stsc = eigene
      .map(({ n }, i) => [i + 1, n, 1])
      .filter(([, n], i, alle) => i === 0 || alle[i - 1][1] !== n);
    const keys = spur.stuecke.flatMap((x, i) => (x.key ? [i + 1] : []));
    return kasten(
      'stbl',
      voll('stsd', 0, u32(1), beschreibung),
      voll('stts', 0, u32(stts.length, ...stts.flat())),
      ...(name === 'bild' ? [voll('stss', 0, u32(keys.length, ...keys))] : []),
      voll('stsc', 0, u32(stsc.length, ...stsc.flat())),
      voll('stsz', 0, u32(0, spur.stuecke.length), u32(...spur.stuecke.map((x) => x.d.length))),
      voll('stco', 0, u32(eigene.length, ...eigene.map((x) => x.stelle))),
    );
  };

  const avc1 = kasten(
    'avc1',
    u32(0),
    u16(0, 1),
    Buffer.alloc(16),
    u16(1920, 1080),
    u32(0x480000, 0x480000, 0),
    u16(1),
    Buffer.alloc(32),
    u16(24, 0xffff),
    kasten('avcC', u8(...angaben.bild)),
  );
  const deskriptor = (art, ...inhalt) => {
    const d = Buffer.concat(inhalt);
    return Buffer.concat([u8(art, d.length), d]);
  };
  const mp4a = kasten(
    'mp4a',
    u32(0),
    u16(0, 1),
    u32(0, 0),
    u16(1, 16, 0, 0),
    u32(RATE * 65536),
    voll(
      'esds',
      0,
      deskriptor(
        3,
        u16(2),
        u8(0),
        deskriptor(
          4,
          u8(0x40, 0x15, 0, 0, 0),
          u32(128000, 128000),
          deskriptor(5, u8(...angaben.ton)),
        ),
        deskriptor(6, u8(2)),
      ),
    ),
  );
  const spur = (nr, name, daten, beschreibung, basis) =>
    kasten(
      'trak',
      voll(
        'tkhd',
        3,
        u32(0, 0, nr, 0, zeit, 0, 0),
        u16(0, 0, name === 'ton' ? 0x100 : 0, 0),
        MATRIX,
        u32(...(name === 'bild' ? [1920 * 65536, 1080 * 65536] : [0, 0])),
      ),
      kasten(
        'mdia',
        voll('mdhd', 0, u32(0, 0, RATE, zeit), u16(0x10b2, 0)), // Sprache „deu“
        voll('hdlr', 0, u32(0), Buffer.from(name === 'bild' ? 'vide' : 'soun'), Buffer.alloc(13)),
        kasten(
          'minf',
          name === 'bild' ? voll('vmhd', 1, Buffer.alloc(8)) : voll('smhd', 0, Buffer.alloc(4)),
          kasten('dinf', voll('dref', 0, u32(1), voll('url ', 1))),
          tabelle(name, daten, beschreibung, basis),
        ),
      ),
    );
  /** Kapitelmarken, wie sie zum Beispiel VLC anzeigt. */
  const marken = () => {
    const alle = kapitel.map((titel, i) => {
      const text = Buffer.from(titel);
      const wann = Buffer.alloc(8);
      wann.writeBigUInt64BE(BigInt(Math.round((anfaenge[i] / RATE) * 1e7)));
      return Buffer.concat([wann, u8(text.length), text]);
    });
    return kasten('udta', kasten('chpl', u8(1, 0, 0, 0), u32(0), u8(alle.length), ...alle));
  };
  const ftyp = kasten('ftyp', Buffer.from('isom'), u32(512), Buffer.from('isomiso2avc1mp41'));
  const moov = (basis) =>
    kasten(
      'moov',
      voll(
        'mvhd',
        0,
        u32(0, 0, RATE, zeit, 0x10000),
        u16(0x100, 0),
        u32(0, 0),
        MATRIX,
        Buffer.alloc(24),
        u32(3),
      ),
      spur(1, 'bild', bild, avc1, basis),
      spur(2, 'ton', ton, mp4a, basis),
      ...(kapitel.length ? [marken()] : []),
    );
  const basis = ftyp.length + moov(0).length + 8;
  const daten = pakete.flatMap((p) => p.stuecke.map((x) => x.d));
  const groesse = daten.reduce((s, d) => s + d.length, 8);
  writeFileSync(
    ziel,
    Buffer.concat([ftyp, moov(basis), u32(groesse), Buffer.from('mdat'), ...daten]),
  );
  return { dauer: zeit / RATE, anfaenge: anfaenge.map((a) => a / RATE) };
}
