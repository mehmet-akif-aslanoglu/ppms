/**
 * Erstellt ein Kapitel: node schulung/erstelle.mjs termin-eintragen
 * Das Gesamtvideo entsteht danach mit gesamt.mjs.
 * Mit --probe läuft das Kapitel schnell und ohne Ton durch, dabei entsteht ein Bild je Satz.
 * Die Demo muss auf Port 4210 laufen: npx ng serve perspektive-frontend --port 4210
 * Ton, Aufnahme und Schnitt passieren nur auf diesem Rechner.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { starteBrowser, warte } from './browser.mjs';
import { dateiname } from './kapitel/reihenfolge.mjs';
import { liesSpuren, schreibeMp4 } from './mp4.mjs';

const DEMO = 'http://localhost:4210';
/** Piper mit der Stimme „Thorsten“ (CC0), liegt neben dem Projekt. */
const SPRACHAUSGABE = join(import.meta.dirname, '../../Sprachausgabe');
const hier = import.meta.dirname;
const probe = process.argv.includes('--probe');
/** Im Probelauf sind alle Pausen kurz. */
const pause = (ms) => warte(probe ? Math.min(ms, 40) : ms);
const name = process.argv[2] ?? '';
if (!/^[a-z0-9-]+$/.test(name)) throw new Error('Bitte ein Kapitel angeben');
const { szenen, titel, unter, start } = await import(`./kapitel/${name}.mjs`);
const REIHE = 'Perspektive Mitgliedsmanagement';

/** Mit --schnitt=ORDNER wird eine vorhandene Aufnahme nur neu geschnitten. */
const alt = process.argv.find((a) => a.startsWith('--schnitt='))?.slice(10);
const arbeit = alt ?? mkdtempSync(join(tmpdir(), 'ppms-video-'));
mkdirSync(join(arbeit, 'ton'), { recursive: true });
mkdirSync(join(arbeit, 'bild'), { recursive: true });

/** Länge einer WAV-Datei in Sekunden. */
function laenge(datei) {
  const b = readFileSync(datei);
  const proSekunde = b.readUInt32LE(28);
  return (b.length - b.indexOf('data') - 8) / proSekunde;
}

function sprich() {
  const texte = join(arbeit, 'texte.json');
  writeFileSync(texte, JSON.stringify(szenen.map((s) => s.text)));
  execFileSync(
    join(SPRACHAUSGABE, 'programm/Scripts/python.exe'),
    [
      join(hier, 'ton.py'),
      join(SPRACHAUSGABE, 'stimmen/de_DE-thorsten-high.onnx'),
      texte,
      join(arbeit, 'ton'),
    ],
    { stdio: ['ignore', 'inherit', 'pipe'] },
  );
  return szenen.map((_, i) => laenge(join(arbeit, 'ton', `${i}.wav`)));
}

async function nimmAuf(laengen) {
  const b = await starteBrowser({ breite: 1440, hoehe: 900, faktor: 4 / 3 });
  try {
    await b.sende('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 810,
      deviceScaleFactor: 4 / 3,
      mobile: false,
    });
    await b.sende('Page.navigate', { url: `${DEMO}/login` });
    const bis = async (code, was) => {
      for (let i = 0; i < 100; i++) {
        if (await b.js(code)) return;
        await warte(100);
      }
      throw new Error(`Nicht gefunden: ${was}`);
    };
    await bis(`!!document.querySelector('form button[type=submit]')`, 'Anmeldung');
    // Nie etwas anderes als die Demo aufnehmen: Auf der echten Seite stehen echte Mitglieder.
    if (!(await b.js(`document.body.innerText.includes('Demo-Zugang ist schon eingetragen')`))) {
      throw new Error(`${DEMO} ist nicht die Demo. Es wurde nichts aufgenommen.`);
    }
    if (start !== 'login') {
      await b.js(`document.querySelector('form button[type=submit]').click()`);
      await bis(`!!document.querySelector('button[aria-label="Neuer Termin"]')`, 'Übersicht');
    }
    await b.js('document.fonts.ready.then(() => true)');
    await warte(800);
    await b.js(readFileSync(join(hier, 'buehne.js'), 'utf8'));

    const q = JSON.stringify;
    const ort = async (sel) => {
      await bis(`!!buehne.finde(${q(sel)})`, sel);
      return b.js(`(async () => {
        const e = buehne.finde(${q(sel)});
        const r = e.getBoundingClientRect();
        if (r.top < 80 || r.bottom > innerHeight - 110) {
          e.scrollIntoView({ block: r.height > 560 ? 'start' : 'center', behavior: 'smooth' });
          await new Promise((ok) => setTimeout(ok, 600));
        }
        const { x, y, width: b, height: h } = e.getBoundingClientRect();
        return { x, y, b, h };
      })()`);
    };
    const druecke = async (x, y, clickCount = 1) => {
      const p = { x, y, button: 'left', clickCount };
      await b.sende('Input.dispatchMouseEvent', { ...p, type: 'mousePressed' });
      await b.sende('Input.dispatchMouseEvent', { ...p, type: 'mouseReleased' });
    };
    const fahre = async (x, y) => {
      await b.js(`buehne.fahre(${x}, ${y})`);
      await b.sende('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    };
    const s = {
      warte: pause,
      js: b.js,
      /** Blendet etwas aus, bis die Beispieldaten daraus entfernt sind. Mit '' ist alles wieder da. */
      verstecke: (css) =>
        b.js(`(() => {
          document.getElementById('versteckt')?.remove();
          if (${q(css)}) {
            const stil = Object.assign(document.createElement('style'), { id: 'versteckt' });
            stil.textContent = ${q(css)} + '{opacity:0}';
            document.head.append(stil);
          }
        })()`),
      /** Leert Felder, die nur in der Demo ausgefüllt sind. */
      leere: (css) =>
        b.js(`document.querySelectorAll(${q(css)}).forEach((e) => {
          e.value = '';
          e.dispatchEvent(new Event('input', { bubbles: true }));
        })`),
      titelbild: () =>
        b.js(`buehne.titel(${q(titel)}, ${q(titel === REIHE ? '' : REIHE)}, ${q(unter ?? '')})`),
      titelbildWeg: () => b.js('buehne.titelWeg()'),
      async zeige(sel, ms) {
        const r = await ort(sel);
        await fahre(r.x + r.b * 0.6, r.y + r.h * 0.7);
        await b.js(`buehne.rahmen(${q(r)}, ${probe ? 50 : ms})`);
      },
      async klick(sel, { alles = false } = {}) {
        const r = await ort(sel);
        const [x, y] = [r.x + Math.min(r.b / 2, 160), r.y + r.h / 2];
        await fahre(x, y);
        await b.js('buehne.welle()');
        await druecke(x, y);
        if (alles) await b.js(`buehne.finde(${q(sel)}).select()`);
        await warte(350);
        await b.js('buehne.nachOben()');
      },
      async tippe(text, abstand = 130) {
        for (const zeichen of text) {
          await b.sende('Input.insertText', { text: zeichen });
          await pause(abstand);
        }
      },
      async waehle(sel, wert, lesen = 1200) {
        const r = await ort(sel);
        await fahre(r.x + r.b / 2, r.y + r.h / 2);
        await b.js('buehne.welle()');
        await b.js(`buehne.finde(${q(sel)}).focus()`);
        const ziel = await b.js(`buehne.liste(buehne.finde(${q(sel)}), ${q(wert)})`);
        await pause(lesen);
        await b.js(`buehne.fahre(${ziel.x}, ${ziel.y})`);
        await b.js('buehne.listeMarkiere(); buehne.welle()');
        await warte(350);
        await b.js(`(() => {
          const e = buehne.finde(${q(sel)});
          e.selectedIndex = [...e.options].findIndex((o) => o.text.trim() === ${q(wert)});
          e.dispatchEvent(new Event('change', { bubbles: true }));
          buehne.listeWeg();
        })()`);
        await warte(300);
      },
    };

    if (probe) {
      const foto = async (n) => {
        const { data } = await b.sende('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
        writeFileSync(join(arbeit, 'bild', `${n}.jpg`), Buffer.from(data, 'base64'));
      };
      for (const [i, szene] of szenen.entries()) {
        try {
          await szene.tun(s);
        } finally {
          await warte(400);
          await foto(i);
        }
      }
      return null;
    }

    const bilder = [];
    b.bei('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      b.sende('Page.screencastFrameAck', { sessionId }).catch(() => {});
      bilder.push({ zeit: metadata.timestamp, data });
    });
    await s.titelbild();
    await warte(600);
    await b.sende('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: 1920,
      maxHeight: 1080,
    });
    while (!bilder.length) await warte(20);
    const beginn = Date.now() / 1000;
    const ton = [];
    for (const [i, szene] of szenen.entries()) {
      await warte(450);
      ton.push(Date.now() / 1000 - beginn);
      // Die nächste Szene beginnt erst, wenn Satz und Handgriff beide fertig sind.
      await Promise.all([warte(laengen[i] * 1000), szene.tun(s)]);
      console.log(`${ton[i].toFixed(1).padStart(6)} s  ${szene.text}`);
    }
    await warte(2200);
    const dauer = Date.now() / 1000 - beginn;
    await b.sende('Page.stopScreencast');
    bilder.forEach((x, i) =>
      writeFileSync(join(arbeit, 'bild', `${i}.jpg`), Buffer.from(x.data, 'base64')),
    );
    return { bilder: bilder.map((x) => Math.max(0, x.zeit - beginn)), ton, dauer };
  } finally {
    await b.schliesse();
  }
}

async function schneide(plan) {
  const spuren = join(hier, 'aufnahmen', `${name}.spuren`);
  const ziel = join(hier, 'fertig', dateiname(name));
  mkdirSync(join(hier, 'aufnahmen'), { recursive: true });
  mkdirSync(join(hier, 'fertig'), { recursive: true });
  let angekommen;
  const video = new Promise((ok) => (angekommen = ok));
  const server = createServer(async (req, res) => {
    if (req.method === 'POST') {
      const teile = [];
      for await (const t of req) teile.push(t);
      writeFileSync(spuren, Buffer.concat(teile));
      res.end();
      return angekommen();
    }
    const pfad = new URL(req.url, 'http://x').pathname.slice(1);
    if (pfad === 'schnitt.html') {
      res.setHeader('Content-Type', 'text/html');
      return res.end(readFileSync(join(hier, pfad)));
    }
    if (pfad === 'plan.json' || /^(ton\/\d+\.wav|bild\/\d+\.jpg)$/.test(pfad)) {
      return res.end(readFileSync(join(arbeit, pfad)));
    }
    res.statusCode = 404;
    res.end();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const b = await starteBrowser({ breite: 1280, hoehe: 720 });
  try {
    await b.sende('Page.navigate', {
      url: `http://127.0.0.1:${server.address().port}/schnitt.html`,
    });
    for (let i = 0; i < 50 && !(await b.js('!!window.schneide')); i++) await warte(100);
    const zuLange = warte((plan.dauer * 3 + 60) * 1000).then(() => {
      throw new Error('Der Schnitt dauert zu lange');
    });
    // Ein Fehler in der Seite bricht ab, fertig ist es aber erst, wenn das Video da ist.
    const fehler = new Promise((_, nein) => b.js('schneide()').catch(nein));
    await Promise.race([video, zuLange, fehler]);
  } finally {
    await b.schliesse();
    server.closeAllConnections();
    server.close();
  }
  // Im Gesamtvideo fehlt der Schlusssatz, dort geht es gleich mit dem nächsten Kapitel weiter.
  writeFileSync(`${spuren}.json`, JSON.stringify({ titel, schluss: plan.ton.at(-1) - 0.2 }));
  schreibeMp4(ziel, [liesSpuren(spuren)]);
  return ziel;
}

try {
  if (probe) {
    await nimmAuf();
  } else {
    const plan = alt
      ? JSON.parse(readFileSync(join(arbeit, 'plan.json')))
      : await nimmAuf(sprich());
    writeFileSync(join(arbeit, 'plan.json'), JSON.stringify(plan));
    console.log(`${plan.bilder.length} Bilder, ${plan.dauer.toFixed(1)} s`);
    console.log(await schneide(plan));
    rmSync(arbeit, { recursive: true, force: true });
  }
} catch (fehler) {
  console.error(fehler);
  process.exitCode = 1;
}
// Nach einem Fehler und im Probelauf bleibt der Ordner zum Ansehen liegen.
if (existsSync(arbeit)) console.log('Arbeitsordner:', arbeit);
process.exit();
