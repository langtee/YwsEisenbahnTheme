// Sprache wie ein Besucher umschalten: Startseite, Kategorie, Artikel; Englisch, Spanisch, Deutsch.
//   Live:     YWS_LIVE=1 node dev/live-sprache.mjs <Bilderordner>
//   Test-VM:  node dev/live-sprache.mjs <Bilderordner>
// Endet mit Fehler, wenn ein Eintrag verdeckt ist, die Sprache nicht wechselt oder die Seite zu breit ist.
// Kein Ausweichen auf Klicks per Skript: was hier rot ist, kann auch ein Besucher nicht.
import fs from 'node:fs';
import { kopf, BASIS } from './kopf.mjs';

const ZIEL = process.argv[2];
if (!ZIEL) { console.error('Bilderordner fehlt.'); process.exit(2); }
fs.mkdirSync(ZIEL, { recursive: true });
const SPRACHEN = [['English', 'en-GB'], ['Español', 'es-ES'], ['Deutsch', 'de-DE']];
let fehler = 0;
const pruefe = (ok, text) => { if (!ok) fehler++; console.log(ok ? 'ok    ' : 'FEHLER', text); };

for (const w of (process.env.BREITEN || '1024,1280,1440,1920,390').split(',').map(Number)) {
  const k = await kopf(w);
  await k.geh(BASIS + '/LoksWagen/');
  const artikel = await k.s.js(`document.querySelector('a.product-name')?.href`);
  for (const [seite, url] of [['Startseite', BASIS + '/'], ['Kategorie', BASIS + '/LoksWagen/'], ['Artikel', artikel]]) {
    await k.geh(url);
    for (const [name, lang] of SPRACHEN) {
      let stand = await k.oeffneSprache();
      if (stand === 'ok') {
        if (seite === 'Startseite' && name === 'English') await k.s.bild(`${ZIEL}/sprache-${w}.png`, false);
        stand = await k.klick(k.sprachEintrag(name));
      }
      const gewechselt = stand === 'ok' && await k.warte(`document.documentElement.lang === '${lang}' && document.readyState === 'complete'`);
      await k.s.ruhe();
      const breit = await k.zuBreit();
      pruefe(gewechselt && !breit, `${w} ${seite} -> ${name}: ${gewechselt ? await k.s.js('location.pathname.slice(0, 40)') : stand === 'ok' ? 'Sprache wechselt nicht' : stand}${breit ? ', Seite zu breit' : ''}`);
      if (!gewechselt) break; // ab hier stimmt der Ausgangszustand nicht mehr
    }
  }
  pruefe(!k.s.fehler.length, `${w} Skriptfehler: ${[...new Set(k.s.fehler)].join(' | ').slice(0, 200) || 'keine'}`);
  k.b.ende();
}
console.log(fehler ? `${fehler} Fehler` : 'Alles bestanden');
process.exit(fehler ? 1 : 0);
