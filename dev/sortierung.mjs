/*
 * Prüft, dass verkaufte Stücke in jeder Sortierung am Ende stehen:  node dev/sortierung.mjs [Pfad]
 * Blättert alle Seiten der Kategorie durch und sucht nach einem verfügbaren Stück hinter einem verkauften.
 */
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan';
const PFAD = process.argv[2] || '/LoksWagen/Spur-N/';
const b = await starte();
const s = await b.seite(1280);
await s.gehe(B + PFAD);
const sorten = await s.js(`[...new Set([...document.querySelectorAll('.sorting option, select[name=order] option')].map(o => o.value).filter(Boolean))]`);
console.log('Angeboten:', sorten.join(', '));
const seiten = async (url) => {
  const folge = [];
  for (let p = 1; ; p++) {
    const teil = await s.js(`fetch(${JSON.stringify(url)} + '&p=' + ${p}).then(r => r.text()).then(t => [...new DOMParser().parseFromString(t, 'text/html').querySelectorAll('.cms-element-product-listing .product-box, .search-page .product-box')].map(k => k.querySelector('.yws-schild') ? 1 : 0))`);
    folge.push(...teil);
    if (teil.length < 24) return folge;
  }
};
for (const [name, url] of [...sorten.map(o => [o, `${PFAD}?order=${o}`]), ['Suche score', '/search?search=Arnold&order=score']]) {
  const f = await seiten(url);
  const erstes = f.indexOf(1);
  console.log(name, 'Karten', f.length, 'verkauft', f.filter(Boolean).length, erstes >= 0 && f.slice(erstes).includes(0) ? 'FALSCH GEMISCHT' : 'ok');
}
b.ende();
