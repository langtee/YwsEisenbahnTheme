/*
 * Prüft das Theme auf der Test-VM und legt Bildschirmfotos ab:  node dev/pruefung.mjs <Ordner>
 * Die Kasse endet hier beim Formular, es entsteht kein Konto. Weiter bis vor den Bestellknopf: dev/kasse.mjs
 */
import fs from 'node:fs';
import { starte } from './browser.mjs';

const B = 'http://eisenbahn.swmig.lan';
const ZIEL = process.argv[2] || abbruch('Zielordner fehlt.');
function abbruch(t) { console.error(t); process.exit(2); }
fs.mkdirSync(ZIEL, { recursive: true });
const BILDER = [1280, 390];
const BREITEN = [1280, 1440, 375, 390];
const b = await starte();
const s = await b.seite(1280);

const groesse = async (w) => {
  await s.s('Emulation.setDeviceMetricsOverride', { width: w, height: w < 768 ? 844 : 900, deviceScaleFactor: 1, mobile: w < 768 });
  await s.s('Emulation.setTouchEmulationEnabled', { enabled: w < 768 });
};
const warte = async (ausdruck) => {
  const ende = Date.now() + 20000;
  while (!(await s.js(ausdruck).catch(() => false))) {
    if (Date.now() > ende) throw new Error('Zustand nicht erreicht: ' + ausdruck);
    await new Promise(r => setTimeout(r, 100));
  }
};
const klick = async (sel) => {
  await s.js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => x.getBoundingClientRect().width > 0); if (!e) throw new Error('nicht sichtbar: ' + ${JSON.stringify(sel)}); e.scrollIntoView({block:'center'}); e.click(); })()`);
  await new Promise(r => setTimeout(r, 300));
  await s.ruhe();
};
const pruefe = async (name, url) => {
  for (const w of BREITEN) {
    await groesse(w);
    await s.gehe(url);
    const i = await s.js(`(() => { const sichtbar = q => [...document.querySelectorAll(q)].some(e => e.getBoundingClientRect().width > 0);
      return { ort: location.pathname, breit: document.documentElement.scrollWidth, logo: sichtbar('.header-logo-main-img'), konto: sichtbar('.account-menu-btn'), warenkorb: sichtbar('.header-cart-btn'),
      suche: sichtbar('.header-search-input'), menue: sichtbar('.main-navigation-link, .nav-main-toggle-btn'), leiste: sichtbar('.top-bar .yws-schwestershops'), kopfKasse: sichtbar('.header-minimal .header-logo-main-img'), urlaub: !!document.querySelector('.yws-urlaub') }; })()`);
    console.log(name, w, JSON.stringify(i), i.breit > w ? 'ZU BREIT' : 'ok');
    if (BILDER.includes(w)) await s.bild(`${ZIEL}/${name}-${w}.png`, false);
  }
};

await s.gehe(B + '/');
await klick('.js-cookie-permission-button button, .cookie-permission-button button, .js-cookie-accept-essential-button').catch(e => console.log('Cookie-Hinweis:', e.message));
const ziele = await s.js(`({ kategorie: [...document.querySelectorAll('.main-navigation-link')].map(a => a.href).find(h => h.includes('LoksWagen')),
  artikel: [...document.querySelectorAll('.product-box')].filter(k => k.querySelector('.btn-buy')).map(k => k.querySelector('a.product-name').href)[0] })`);
console.log(JSON.stringify(ziele));

await pruefe('1-startseite', B + '/');
await pruefe('2-kategorie', ziele.kategorie);
await pruefe('3-artikel', ziele.artikel);

// Handy-Menü und Fuß
await groesse(390);
await s.gehe(B + '/');
await klick('.nav-main-toggle-btn');
await warte(`!!document.querySelector('.offcanvas.show .yws-schwestershops')`);
console.log('Menü 390', JSON.stringify(await s.js(`({ shops: [...document.querySelectorAll('.offcanvas.show .yws-schwestershops a')].map(a => a.href), sprache: !!document.querySelector('.offcanvas.show .navigation-offcanvas-actions').innerText.trim() })`)));
await s.bild(`${ZIEL}/6-menue-390.png`, false);
for (const w of BILDER) {
  await groesse(w);
  await s.gehe(B + '/');
  const r = await s.js(`(() => { document.querySelector('.cookie-permission-container')?.remove(); const f = document.querySelector('.footer-main'); const r = f.getBoundingClientRect(); return { y: r.y + scrollY, h: r.height, links: [...document.querySelectorAll('.footer-main a, .footer-main button')].map(a => a.textContent.trim()).filter(Boolean), widerruf: [...document.querySelectorAll('a, button')].filter(a => /Vertrag widerrufen/.test(a.textContent) && a.getBoundingClientRect().width).map(a => Math.round(a.getBoundingClientRect().height)) }; })()`);
  console.log('Fuß', w, JSON.stringify(r.links), 'Widerruf-Knopf Höhe', JSON.stringify(r.widerruf));
  const bild = await s.s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: r.y, width: w, height: r.h, scale: 1 } });
  fs.writeFileSync(`${ZIEL}/7-fuss-${w}.png`, Buffer.from(bild.data, 'base64'));
}

// Warenkorb
await groesse(1280);
await s.gehe(ziele.artikel);
await klick('.btn-buy');
await warte(`!!document.querySelector('.offcanvas.show .line-item')`);
await pruefe('4-warenkorb', B + '/checkout/cart');

// Kasse: Seite mit Anmeldung und Gastbestellung
await pruefe('5-kasse', B + '/checkout/register');
console.log('Kasse', JSON.stringify(await s.js(`({ formular: !!document.querySelector('form.register-form'), kopf: !!document.querySelector('.header-minimal'), fuss: !!document.querySelector('.footer-minimal') })`)));

console.log('Gesperrte fremde Adressen:', JSON.stringify([...new Set([...s.anfragen].map(u => new URL(u).hostname).filter(h => h && !h.endsWith('swmig.lan')))]));
console.log('Skriptfehler:', s.fehler.length ? [...new Set(s.fehler)].join(' | ').slice(0, 800) : 'keine');
b.ende();
