/*
 * Widerruf-Seite, Seitenwagen und Warenkorb:  node dev/bestellweg.mjs <Bilderordner> "<Suchwort>"
 * Füllt nichts aus und sendet nichts ab.
 */
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan'; const O = process.argv[2] + '/';
const b = await starte();
for (const w of [1280, 1440, 375, 390]) {
  const s = await b.seite(w, 844);
  await s.gehe(B + '/LoksWagen/');
  await s.js(`document.querySelector('.cookie-permission-container')?.remove()`);
  const knopf = await s.js(`(() => { const a = [...document.querySelectorAll('.footer-main a, .footer-main button')].find(x => /Vertrag widerrufen/.test(x.textContent)); return a.outerHTML.slice(0, 260); })()`);
  if (w === 1280) console.log('Knopf:', knopf.replace(/\s+/g, ' '));
  await s.js(`[...document.querySelectorAll('.footer-main a, .footer-main button')].find(x => /Vertrag widerrufen/.test(x.textContent)).click()`);
  await new Promise(r => setTimeout(r, 800)); await s.ruhe();
  console.log(w, 'Widerruf öffnet', await s.js(`(() => { const m = document.querySelector('.modal.show') || document; return JSON.stringify({ ort: location.pathname, fenster: !!document.querySelector('.modal.show'), titel: (m.querySelector('.modal-title, h1, h2, .card-title')?.innerText || '').slice(0, 80), felder: [...m.querySelectorAll('form input:not([type=hidden]), form textarea')].map(e => e.name).filter(Boolean).slice(0, 8), knopf: m.querySelector('form button[type=submit]')?.innerText.trim() }); })()`));
  await s.js(`document.querySelector('.cookie-permission-container')?.remove()`);
  await s.bild(O + `11-widerruf-${w}.png`, true);
  // langer Titel in den Warenkorb
  await s.gehe(B + '/search?search=' + encodeURIComponent(process.argv[3]));
  const ok = await s.js(`(() => { const k = [...document.querySelectorAll('.product-box')].sort((a, c) => c.querySelector('.product-name').innerText.length - a.querySelector('.product-name').innerText.length).find(x => x.querySelector('.btn-buy')); if (!k) return false; k.querySelector('.btn-buy').click(); return k.querySelector('.product-name').innerText.length; })()`);
  await new Promise(r => setTimeout(r, 1500)); await s.ruhe();
  await s.js(`document.querySelector('.cookie-permission-container')?.remove()`);
  await s.bild(O + `12-seitenwagen-${w}.png`, false);
  await s.gehe(B + '/checkout/cart');
  console.log(w, 'Warenkorb Titel', ok, await s.js(`JSON.stringify({ breit: document.documentElement.scrollWidth, trennung: getComputedStyle(document.querySelector('.line-item-label')).hyphens })`));
  await s.js(`document.querySelectorAll('img').forEach(i => i.loading = 'eager')`); await s.ruhe();
  await s.js(`document.querySelector('.cookie-permission-container')?.remove()`);
  await s.bild(O + `13-warenkorb-${w}.png`, true);
  if (s.fehler.length) console.log('Fehler', s.fehler[0].slice(0, 200));
}
b.ende();
