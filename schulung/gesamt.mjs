/** Fügt die fertigen Kapitel zu einem Video zusammen und schreibt alle Texte zum Nachlesen auf: node schulung/gesamt.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REIHENFOLGE } from './kapitel/reihenfolge.mjs';
import { liesSpuren, schreibeMp4 } from './mp4.mjs';

const hier = import.meta.dirname;
const teile = REIHENFOLGE.map((name, i) => {
  const datei = join(hier, 'aufnahmen', `${name}.spuren`);
  const { titel, schluss } = JSON.parse(readFileSync(`${datei}.json`));
  // Nur das letzte Kapitel behält seinen Schluss, „Willkommen“ hat keinen eigenen.
  const ganz = i === 0 || i === REIHENFOLGE.length - 1;
  return { titel, spuren: liesSpuren(datei, ganz ? undefined : schluss) };
});
const ziel = join(hier, 'fertig', 'Gesamtvideo.mp4');
const { dauer, anfaenge } = schreibeMp4(
  ziel,
  teile.map((t) => t.spuren),
  teile.map((t) => t.titel),
);
const uhr = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
teile.forEach((t, i) => console.log(uhr(anfaenge[i]).padStart(6), t.titel));
console.log(uhr(dauer).padStart(6), 'Ende', ziel);

let texte = '# Schulungsvideos: gesprochene Texte\n';
for (const [i, name] of REIHENFOLGE.entries()) {
  const { titel, szenen } = await import(`./kapitel/${name}.mjs`);
  texte += `\n## ${i}. ${titel}\n\n${szenen.map((s) => `- ${s.text}`).join('\n')}\n`;
}
writeFileSync(join(hier, 'fertig', 'Texte.md'), texte);
