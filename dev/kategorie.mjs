/*
 * Sonderfälle von Kategorie und Produktkarte:  node dev/kategorie.mjs <Bilderordner>
 * Legt ganzseitige Bilder bei 1280, 1440, 375 und 390 px ab. Sendet nichts ab.
 * Weitere Seiten als name=pfad anhängen, z. B. 8-ohne-foto=/search?search=…
 */
import fs from 'node:fs';
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan';
const ZIEL = process.argv[2];
if (!ZIEL) { console.error('Zielordner fehlt.'); process.exit(2); }
fs.mkdirSync(ZIEL, { recursive: true });
const SEITEN = {
  '1-kategorie': '/LoksWagen/',
  '2-kategorie-ende': '/LoksWagen/Spur-N/?order=price-asc&p=LETZTE',
  '3-viele-reiter': '/LoksWagen/Spur-H0/',
  '4-unterste-ebene': '/LoksWagen/Spur-N/Arnold/Lokomotiven/Diesellok/',
  '6-leere-kategorie': '/navigation/077d16329414418581724130e797135b',
  '7-suche': '/search?search=Arnold&order=score',
  '10-startseite': '/',
};
for (const a of process.argv.slice(3)) SEITEN[a.slice(0, a.indexOf('='))] = a.slice(a.indexOf('=') + 1);
const b = await starte();
const s = await b.seite(1280);
const groesse = async (w) => {
  await s.s('Emulation.setDeviceMetricsOverride', { width: w, height: w < 768 ? 844 : 900, deviceScaleFactor: 1, mobile: w < 768 });
  await s.s('Emulation.setTouchEmulationEnabled', { enabled: w < 768 });
};
// Bilder laden sonst erst beim Scrollen und fehlen im ganzseitigen Foto
const bilderLaden = () => s.js(`(async () => { document.querySelector('.cookie-permission-container')?.remove();
  const alle = [...document.images]; alle.forEach(i => i.loading = 'eager');
  await Promise.race([Promise.all(alle.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 20000))]); })()`);

// letzte Seite einer Liste suchen: dort stehen die verkauften Stücke
const letzte = async (pfad) => {
  await s.gehe(B + pfad.replace('LETZTE', '1'));
  return pfad.replace('LETZTE', await s.js(`Math.max(1, ...[...document.querySelectorAll('.pagination [data-page]')].map(e => Number(e.dataset.page) || 1))`));
};
for (let [name, pfad] of Object.entries(SEITEN)) {
  if (pfad.includes('LETZTE')) pfad = await letzte(pfad);
  for (const w of [1280, 1440, 375, 390]) {
    await groesse(w);
    await s.gehe(B + pfad);
    await bilderLaden();
    const i = await s.js(`(() => { const r = [...document.querySelectorAll('.yws-reiter li')]; const l = document.querySelector('.yws-reiter'); const a = l?.querySelector('[aria-current]');
      const sicht = x => x.getBoundingClientRect().width > 0;
      return { breit: document.documentElement.scrollWidth, karten: document.querySelectorAll('.product-box').length, verkauft: document.querySelectorAll('.yws-schild').length,
        preisBeiVerkauft: document.querySelectorAll('.product-box:has(.yws-schild) .product-price').length, aehnlich: document.querySelectorAll('.yws-aehnlich').length,
        reiter: r.length, reiterZeilen: new Set(r.map(x => Math.round(x.getBoundingClientRect().y))).size, reiterScrollt: l ? l.scrollWidth > l.clientWidth : false,
        aktiv: a ? a.innerText + (a.getBoundingClientRect().left >= 0 && a.getBoundingClientRect().right <= innerWidth ? ' (sichtbar)' : ' (außerhalb)') : '',
        liste: [...document.querySelectorAll('.category-navigation-box')].some(sicht), filter: [...document.querySelectorAll('.filter-panel-wrapper-toggle, .filter-panel')].some(sicht),
        fotoFehlt: document.querySelectorAll('.product-image-placeholder').length, layouts: [...new Set([...document.querySelectorAll('.product-box')].map(k => [...k.classList].find(c => c.startsWith('box-'))))].join(), abgeschnitten: [...document.querySelectorAll('.product-name')].filter(n => n.scrollHeight > n.clientHeight + 1 && n.clientHeight).length,
        kartenHoeheBild: [...new Set([...document.querySelectorAll('.product-image-wrapper')].map(x => Math.round(x.getBoundingClientRect().height)))].join('/'),
        laengsterTitel: Math.max(0, ...[...document.querySelectorAll('.product-name')].map(n => n.innerText.length)),
        leer: document.querySelector('.cms-element-product-listing .alert')?.innerText.trim() || '' }; })()`);
    console.log(name, w, JSON.stringify(i), i.breit > w ? 'ZU BREIT' : 'ok');
    await s.bild(`${ZIEL}/${name}-${w}.png`, true);
  }
}
console.log('Skriptfehler:', s.fehler.length ? [...new Set(s.fehler)].join(' | ').slice(0, 500) : 'keine');
b.ende();
