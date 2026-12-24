/*
 * Geht als Gast mit erfundenen Daten bis zur Bestätigungsseite:  node dev/kasse.mjs <Ordner>
 * Klickt NIE auf den Bestellknopf. Danach das Gastkonto yws-theme-pruefung@example.com auf der VM löschen.
 * Voraussetzung: reCAPTCHA auf der VM aus und die VM verschickt keine Mails.
 */
import fs from 'node:fs';
import { starte } from './browser.mjs';

const B = 'http://eisenbahn.swmig.lan';
const ZIEL = process.argv[2];
if (!ZIEL) { console.error('Zielordner fehlt.'); process.exit(2); }
fs.mkdirSync(ZIEL, { recursive: true });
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

await s.gehe(B + '/Maerklin-4335-Einheitsnebenbahnwagen-2.-Klasse-der-DB-rot/SW22126');
await s.js(`document.querySelector('.js-cookie-permission-button button, .cookie-permission-button button')?.click()`);
await s.ruhe();
await warte(`!document.querySelector('.cookie-permission-container')?.getBoundingClientRect().height`).catch(() => {});
await s.js(`(() => { const e = [...document.querySelectorAll('.btn-buy')].find(x => x.getBoundingClientRect().width); e.scrollIntoView({ block: 'center' }); e.click(); })()`);
await warte(`!!document.querySelector('.offcanvas.show .line-item')`);
await s.gehe(B + '/checkout/register');
console.log('Formular', await s.js(`(() => { const f = document.querySelector('form.register-form');
  const setze = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
  const werte = { 'billingAddress[firstName]': 'Test', 'billingAddress[lastName]': 'Prüfung', email: 'yws-theme-pruefung@example.com', 'billingAddress[street]': 'Musterweg 1', 'billingAddress[zipcode]': '12345', 'billingAddress[city]': 'Musterstadt' };
  for (const [name, v] of Object.entries(werte)) setze(f.querySelector('[name="' + name + '"]'), v);
  // Das versteckte Honeypot-Feld bleibt leer, wie bei einem Menschen
  for (const sel of f.querySelectorAll('select[required]')) if (!sel.value) { const o = [...sel.options].find(x => x.value && !x.disabled && /Deutschland/.test(x.text)) || [...sel.options].find(x => x.value && !x.disabled); if (o) setze(sel, o.value); }
  const land = f.querySelector('select[name*="countryId"]'); if (land) { const o = [...land.options].find(x => /Deutschland/.test(x.text)); if (o) setze(land, o.value); }
  for (const c of f.querySelectorAll('input[type=checkbox][required]')) if (!c.checked) c.click();
  const konto = f.querySelector('input[name="createCustomerAccount"]'); if (konto?.checked) konto.click();
  const fehlt = [...f.querySelectorAll('input, select')].filter(e => !e.checkValidity()).map(e => e.id || e.name);
  if (!fehlt.length) f.querySelector('button[type=submit]').click();
  return JSON.stringify({ kontoAnlegen: !!konto?.checked, fehlt }); })()`));
await warte(`location.pathname === '/checkout/confirm' && document.readyState === 'complete'`).catch(async e => {
  console.log('Meldungen:', await s.js(`[...document.querySelectorAll('.alert, .invalid-feedback')].map(x => x.innerText.trim()).filter(Boolean).join(' | ').slice(0, 400)`));
  await s.bild(`${ZIEL}/fehler.png`);
  b.ende(); throw e;
});
await s.ruhe();
for (const w of [1280, 1440, 375, 390]) {
  await groesse(w);
  await s.gehe(B + '/checkout/confirm');
  const i = await s.js(`({ ort: location.pathname, breit: document.documentElement.scrollWidth, kopf: !!document.querySelector('.header-minimal'), fuss: !!document.querySelector('.footer-minimal'),
    knopf: document.querySelector('#confirmFormSubmit')?.innerText.trim(), meldungen: [...document.querySelectorAll('.alert')].map(x => x.innerText.trim()).join(' | ').slice(0, 200) })`);
  console.log(w, JSON.stringify(i), i.breit > w ? 'ZU BREIT' : 'ok');
  if (w === 1280 || w === 390) await s.bild(`${ZIEL}/5b-bestaetigung-${w}.png`, true);
}
// kurz Englisch und Spanisch: Warenkorb und Bestätigungsseite
for (const pfad of ['/en/checkout/cart', '/en/checkout/confirm', '/es/checkout/cart', '/es/checkout/confirm']) {
  for (const w of [1280, 390]) {
    await groesse(w);
    await s.gehe(B + pfad);
    const i = await s.js(`({ ort: location.pathname, breit: document.documentElement.scrollWidth, knopf: document.querySelector('#confirmFormSubmit')?.innerText.trim() })`);
    console.log(pfad, w, JSON.stringify(i), i.breit > w ? 'ZU BREIT' : 'ok');
    if (pfad.endsWith('confirm')) await s.bild(`${ZIEL}/6-bestaetigung-${pfad.slice(1, 3)}-${w}.png`, true);
  }
}
console.log('Skriptfehler:', s.fehler.length ? [...new Set(s.fehler)].join(' | ').slice(0, 800) : 'keine');
b.ende();
