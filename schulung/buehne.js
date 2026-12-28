/* Läuft nur während der Aufnahme in der Seite: Mauszeiger, Rahmen, Titelbild und Auswahllisten. */
(() => {
  const el = document.createElement('div');
  el.popover = 'manual';
  el.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100vh;margin:0;padding:0;border:0;background:none;pointer-events:none;overflow:hidden;max-width:none;max-height:none';
  el.innerHTML = `
    <div data-t="rahmen" style="position:absolute;border:4px solid #e08a00;border-radius:16px;opacity:0;transition:opacity .25s"></div>
    <div data-t="liste" style="position:absolute;display:none;overflow:hidden;box-sizing:border-box;background:#fff;color:var(--text);border:1px solid var(--field-line);border-radius:8px;box-shadow:0 8px 24px rgba(23,52,58,.25);font-size:16px"></div>
    <div data-t="welle" style="position:absolute;width:44px;height:44px;margin:-22px;border-radius:50%;background:#e08a00;opacity:0"></div>
    <svg data-t="maus" width="30" height="30" viewBox="0 0 24 24" style="position:absolute;left:0;top:0;transform:translate(900px,520px);filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))"><path d="M4 2l15 12-7 1 4 7-3 1.5-4-7-5 5z" fill="#17343a" stroke="#fff" stroke-width="1.5"/></svg>
    <div data-t="titel" style="position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:20px;background:var(--accent-soft);opacity:0;transition:opacity .4s">
      <img src="logo-perspektive.png" width="420" alt=""><p data-t="ueber" style="margin:0;font-size:26px;color:var(--text-2)"></p><p data-t="text" style="margin:0;font-size:52px;font-weight:700;color:var(--text)"></p><p data-t="unter" style="margin:0;font-size:26px;color:var(--text-2)"></p></div>`;
  document.body.append(el);
  const t = (n) => el.querySelector(`[data-t=${n}]`);
  const maus = { x: 900, y: 520 };
  /* Dialoge liegen in der obersten Ebene, die Bühne muss danach wieder darüber. */
  const nachOben = () => {
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  };
  const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
  nachOben();
  window.buehne = {
    /*
     * „button|Speichern“ ist der erste sichtbare Knopf, in dem „Speichern“ steht. Nach „ >> “ wird
     * innerhalb davon weitergesucht.
     */
    finde(wahl) {
      return wahl.split(' >> ').reduce((in_, teil) => {
        const [css, text] = teil.split('|');
        return [...(in_?.querySelectorAll(css) ?? [])].find(
          (e) =>
            !el.contains(e) && e.getClientRects().length && (!text || e.textContent.includes(text)),
        );
      }, document);
    },
    nachOben,
    async fahre(x, y) {
      nachOben();
      const von = { ...maus };
      const dauer = 450 + Math.hypot(x - von.x, y - von.y) * 0.5;
      const start = performance.now();
      await new Promise((fertig) => {
        const schritt = (jetzt) => {
          const p = Math.min(1, Math.max(0, (jetzt - start) / dauer));
          const e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
          maus.x = von.x + (x - von.x) * e;
          maus.y = von.y + (y - von.y) * e;
          t('maus').style.transform = `translate(${maus.x - 5}px,${maus.y - 2}px)`;
          if (p < 1) requestAnimationFrame(schritt);
          else fertig();
        };
        requestAnimationFrame(schritt);
      });
    },
    welle() {
      nachOben();
      Object.assign(t('welle').style, { left: `${maus.x}px`, top: `${maus.y}px` });
      t('welle').animate(
        [
          { transform: 'scale(.3)', opacity: 0.6 },
          { transform: 'scale(1.3)', opacity: 0 },
        ],
        450,
      );
    },
    async rahmen(r, ms) {
      nachOben();
      Object.assign(t('rahmen').style, {
        left: `${r.x - 8}px`,
        top: `${r.y - 8}px`,
        width: `${r.b + 16}px`,
        height: `${r.h + 16}px`,
        opacity: 1,
      });
      await schlaf(ms);
      t('rahmen').style.opacity = 0;
      await schlaf(250);
    },
    titel(text, ueber, unter = '') {
      nachOben();
      t('ueber').textContent = ueber;
      t('text').textContent = text;
      t('unter').textContent = unter;
      t('titel').style.opacity = 1;
      t('maus').style.opacity = 0;
    },
    titelWeg() {
      t('titel').style.opacity = 0;
      t('maus').style.opacity = 1;
    },
    /* Die Liste eines Auswahlfeldes zeichnet sonst Windows, sie fehlt in der Aufnahme. */
    liste(select, wert) {
      nachOben();
      const r = select.getBoundingClientRect();
      const zeilen = [...select.querySelectorAll('option:not(:disabled), optgroup')].map((o) =>
        o.matches('optgroup')
          ? { text: o.label, kopf: true }
          : { text: o.text.trim(), tief: o.parentElement.matches('optgroup') },
      );
      const ziel = zeilen.findIndex((z) => !z.kopf && z.text === wert);
      if (ziel < 0) throw new Error(`„${wert}“ steht nicht zur Auswahl`);
      const hoch = 32;
      const passen = Math.min(zeilen.length, 12);
      const hoehe = passen * hoch + 2;
      const oben = r.bottom + hoehe > innerHeight - 8 ? r.top - hoehe - 4 : r.bottom + 4;
      const ab = Math.max(0, Math.min(ziel - passen + 2, zeilen.length - passen));
      const l = t('liste');
      l.replaceChildren(
        ...zeilen.slice(ab, ab + passen).map((z, i) => {
          const d = document.createElement('div');
          d.textContent = z.text;
          d.style.cssText = `height:${hoch}px;line-height:${hoch}px;padding:0 ${z.tief ? 24 : 12}px;white-space:nowrap;font-weight:${z.kopf ? 600 : 400}`;
          if (ab + i === ziel) d.dataset.ziel = '';
          return d;
        }),
      );
      Object.assign(l.style, {
        left: `${r.x}px`,
        top: `${oben}px`,
        width: `${r.width}px`,
        height: `${hoehe}px`,
        display: 'block',
      });
      const z = l.querySelector('[data-ziel]').getBoundingClientRect();
      return { x: z.x + Math.min(70, z.width / 2), y: z.y + z.height / 2 };
    },
    listeMarkiere: () =>
      (t('liste').querySelector('[data-ziel]').style.background = 'var(--accent-soft)'),
    listeWeg: () => (t('liste').style.display = 'none'),
  };
})();
