// Sprachwahl auf dem Live-Shop wie ein Besucher bedienen:  YWS_LIVE=1 node dev/live-sprache.mjs <Ordner>
import { starte } from './browser.mjs';
const ZIEL = process.argv[2]; const B = 'https://www.modelleisenbahn-langner.de';
const schlaf = ms => new Promise(r => setTimeout(r, ms));
const b = await starte(); const s = await b.seite(1280, 844);
const klick = async (ausdruck) => {
  const p = await s.js(`(() => { const e = ${ausdruck}; if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  if (!p) return false;
  for (const type of ['mousePressed', 'mouseReleased']) await s.s('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 });
  await schlaf(2500); await s.ruhe(); return true;
};
const ort = () => s.js(`location.pathname + ' ' + document.documentElement.lang`);
await s.gehe(B + '/'); await schlaf(800);
console.log('Aufbau:', await s.js(`document.querySelector('.top-bar-language, .top-bar-nav')?.innerHTML.replace(/\\s+/g, ' ').replace(/value="[^"]+"/g, 'value="…"').slice(0, 700)`));
for (const ziel of ['English', 'Español', 'Deutsch']) {
  console.log('öffnen:', await klick(`document.querySelector('.languages-menu .top-bar-nav-btn, .top-bar-language [data-bs-toggle="dropdown"]')`));
  console.log('wählen', ziel, await klick(`[...document.querySelectorAll('.top-bar-language .dropdown-menu.show *')].find(e => e.children.length <= 2 && /${ziel}/.test(e.innerText || ''))`), '->', await ort());
}
console.log('Skriptfehler:', s.fehler.length);
b.ende(); process.exit(0);
