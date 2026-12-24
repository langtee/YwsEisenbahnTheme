/*
 * Prüft die Artikelseite:  node dev/artikel.mjs <Bilderordner> <Fälle.txt>
 * Die Datei hat je Zeile „name<Tab>/pfad“. Legt ganzseitige Bilder ab, sendet nichts ab.
 */
import fs from 'node:fs';
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan';
const [ZIEL, DATEI] = process.argv.slice(2);
if (!DATEI) { console.error('Aufruf: <Bilderordner> <Fälle.txt>'); process.exit(2); }
fs.mkdirSync(ZIEL, { recursive: true });
const FAELLE = fs.readFileSync(DATEI, 'utf8').split('\n').map(z => z.split('\t')).filter(z => z[1]?.startsWith('/'));
const b = await starte();
const s = await b.seite(1280);
for (const [name, pfad] of FAELLE) {
  for (const w of [1280, 1440, 375, 390]) {
    await s.s('Emulation.setDeviceMetricsOverride', { width: w, height: w < 768 ? 812 : 900, deviceScaleFactor: 1, mobile: w < 768 });
    await s.gehe(B + encodeURI(pfad));
    await s.js(`(async () => { document.querySelector('.cookie-permission-container')?.remove(); const alle = [...document.images]; alle.forEach(i => i.loading = 'eager');
      await Promise.race([Promise.all(alle.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 15000))]); })()`);
    const i = await s.js(`(() => { const q = x => document.querySelector(x); const sicht = e => e && e.getBoundingClientRect().height > 0; const knopf = q('.btn-buy'); const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map(e => e.textContent).join(' ');
      return { breit: document.documentElement.scrollWidth, h1: document.querySelectorAll('h1').length, titel: sicht(q('.yws-artikelkopf h1')),
        ueberschrift: q('.yws-angaben h2')?.innerText, zeilen: [...document.querySelectorAll('.yws-angaben dl > div dt')].map(e => e.innerText).join(','),
        knopfUnten: sicht(knopf) ? Math.round(knopf.getBoundingClientRect().bottom + scrollY) : null, mengenfeld: sicht(q('.buy-widget-quantity')),
        verkauft: sicht(q('.yws-verkauft-gross')), preis: sicht(q('.product-detail-price')), aehnlich: sicht(q('.yws-artikelkopf .yws-aehnlich')),
        fotos: document.querySelectorAll('.gallery-slider-item:not(.tns-slide-cloned)').length, vorschau: document.querySelectorAll('.gallery-slider-thumbnails-item:not(.tns-slide-cloned)').length,
        lager: [...new Set([...ld.matchAll(/schema.org\\/(InStock|OutOfStock|LimitedAvailability|PreOrder)/g)].map(m => m[1]))].join(), microdata: [...document.querySelectorAll('[itemprop=availability]')].map(e => e.href.split('/').pop()).join(),
        prozent: [...document.querySelectorAll('.list-price-percentage')].some(sicht) }; })()`);
    console.log(name, w, JSON.stringify(i), i.breit > w ? 'ZU BREIT' : 'ok');
    await s.bild(`${ZIEL}/a-${name}-${w}.png`, true);
    if (w === 375) await s.bild(`${ZIEL}/a-${name}-375-erster-blick.png`, false);
  }
}
console.log('Skriptfehler:', s.fehler.length ? [...new Set(s.fehler)].join(' | ').slice(0, 500) : 'keine');
b.ende();
