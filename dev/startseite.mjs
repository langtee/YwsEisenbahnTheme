/*
 * Prüft die Startseite:  node dev/startseite.mjs <Bilderordner> [/en|/es]
 * Liest nur; schickt nichts ab.
 */
import fs from 'node:fs';
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan';
const [ZIEL, SPRACHE = ''] = process.argv.slice(2);
if (!ZIEL) { console.error('Aufruf: <Bilderordner> [/en|/es]'); process.exit(2); }
fs.mkdirSync(ZIEL, { recursive: true });
const b = await starte();
const s = await b.seite(1280);
for (const w of SPRACHE ? [1280, 375] : [1280, 1440, 375, 390]) {
  await s.s('Emulation.setDeviceMetricsOverride', { width: w, height: w < 768 ? 812 : 900, deviceScaleFactor: 1, mobile: w < 768 });
  await s.gehe(B + SPRACHE + '/');
  await s.js(`(async () => { document.querySelector('.js-cookie-permission-button button, .js-cookie-accept-essential-button, .cookie-permission-button button')?.click();
    document.querySelector('.cookie-permission-container')?.style.setProperty('display', 'none');
    for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0);
    await Promise.race([Promise.all([...document.images].filter(i => i.getClientRects().length).map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 15000))]); })()`);
  console.log(SPRACHE || 'de', w, await s.js(`(() => { const t = q => [...document.querySelectorAll(q)].filter(e => e.getClientRects().length).map(e => e.innerText.trim().replace(/\\s+/g, ' ')); const held = document.querySelector('.yws-held img');
    return JSON.stringify({ breit: document.documentElement.scrollWidth, titel: document.title, h1: t('h1'), alt: held?.alt, heldBild: held?.currentSrc.split('/').pop().split('?')[0], heldHoehe: document.querySelector('.yws-held')?.offsetHeight,
      spuren: t('.yws-spuren > a'), kacheln: t('.yws-kacheln > a'), neu: t('.yws-neu-karte').length, neuVerkauft: t('.yws-neu-karte .yws-schild').length,
      bildFehlt: [...document.images].filter(i => i.getClientRects().length && !i.naturalWidth).map(i => i.src.split('/').pop()), ueber: !!document.querySelector('.yws-ueber'), liste: !!document.querySelector('.cms-element-product-listing'),
      sprungTot: [...document.querySelectorAll('a.skip-to-content-link')].filter(a => !document.querySelector(a.getAttribute('href'))).map(a => a.getAttribute('href')),
      restUnten: Math.round(document.documentElement.scrollHeight - document.querySelector('.footer-main').getBoundingClientRect().bottom - scrollY), spurHoehen: [...document.querySelectorAll('.yws-spuren > a')].map(e => e.offsetHeight + '/' + e.offsetTop + (e.scrollWidth > e.clientWidth ? ' ÜBERLAUF' : '')), neuIds: [...document.querySelectorAll('.yws-neu-karte input[name$="[id]"]')].map(i => i.value),
      roh: (document.body.innerText.match(/ywsTheme\\.[\\w.]+/g) || []).length }); })()`));
  await s.bild(`${ZIEL}/start${SPRACHE.replace('/', '-')}-${w}.png`, true);
}
console.log('Skriptfehler:', s.fehler.length ? [...new Set(s.fehler)].join(' | ').slice(0, 500) : 'keine');
b.ende();
