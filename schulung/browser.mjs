/** Startet ein eigenes Chrome mit leerem Profil und steuert es über das DevTools-Protokoll. */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const warte = (ms) => new Promise((r) => setTimeout(r, ms));

export async function starteBrowser({ breite, hoehe, faktor = 1 }) {
  const profil = mkdtempSync(join(tmpdir(), 'ppms-schulung-'));
  const prozess = spawn(CHROME, [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profil}`,
    `--window-size=${breite},${hoehe}`,
    `--force-device-scale-factor=${faktor}`,
    '--hide-scrollbars',
    '--no-first-run',
    '--lang=de-AT',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    'about:blank',
  ]);
  const adresse = await new Promise((ok, nein) => {
    let text = '';
    prozess.stderr.on('data', (d) => {
      text += d;
      const treffer = text.match(/ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (treffer) ok(`http://127.0.0.1:${treffer[1]}`);
    });
    prozess.on('error', nein);
    prozess.on('exit', () => nein(new Error('Chrome ist nicht gestartet')));
  });
  const seiten = await (await fetch(`${adresse}/json/list`)).json();
  const ws = new WebSocket(seiten.find((s) => s.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));

  let nummer = 0;
  const offen = new Map();
  const zuhoerer = new Map();
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return zuhoerer.get(m.method)?.(m.params);
    const { ok, nein } = offen.get(m.id);
    offen.delete(m.id);
    if (m.error) nein(new Error(m.error.message));
    else ok(m.result);
  });
  const sende = (method, params = {}) =>
    new Promise((ok, nein) => {
      offen.set(++nummer, { ok, nein });
      ws.send(JSON.stringify({ id: nummer, method, params }));
    });
  await sende('Page.enable');
  await sende('Runtime.enable');

  /** Führt JavaScript in der Seite aus und gibt das Ergebnis zurück. */
  const js = async (code) => {
    const r = await sende('Runtime.evaluate', {
      expression: code,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    }
    return r.result.value;
  };

  return {
    sende,
    js,
    bei: (ereignis, fn) => zuhoerer.set(ereignis, fn),
    async schliesse() {
      const beendet = new Promise((ok) => prozess.once('exit', ok));
      sende('Browser.close').catch(() => {});
      await Promise.race([beendet, warte(3000)]);
      if (prozess.exitCode === null) prozess.kill();
      try {
        rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
      } catch {
        // Hält Chrome noch etwas fest, bleibt das leere Profil liegen. Die Aufnahme ist trotzdem gut.
        console.log('Nicht gelöscht:', profil);
      }
    },
  };
}
