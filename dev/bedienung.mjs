/* Bedient Menü, Sprachwahl, Suche, Konto und Fuß und zählt den Urlaubshinweis an der Kasse (mit Artikel im Korb). */
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan';
const b = await starte();
for (const w of [1280, 390]) {
  const s = await b.seite(w, 844);
  const klick = async (sel) => { await s.js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => x.getBoundingClientRect().width > 0); if (!e) throw new Error('nicht sichtbar'); e.click(); })()`); await new Promise(r => setTimeout(r, 400)); await s.ruhe(); };
  const zeig = async (name, a) => console.log(w, name, JSON.stringify(await s.js(a).catch(e => e.message)));
  await s.gehe(B + '/');
  await klick('.js-cookie-permission-button button, .cookie-permission-button button, .js-cookie-accept-essential-button').catch(() => {});
  if (w < 992) { await klick('.nav-main-toggle-btn'); await klick('.offcanvas.show .navigation-offcanvas-actions .dropdown-toggle'); }
  else await klick('.top-bar .top-bar-nav .dropdown-toggle');
  await zeig('Sprachwahl', `[...document.querySelectorAll('.dropdown-menu.show .top-bar-list-item, .dropdown-menu.show label, .dropdown-menu.show button')].map(e => e.innerText.trim()).filter(Boolean)`);
  await s.gehe(B + '/en');
  await zeig('Englisch', `({ shops: [...document.querySelectorAll('.yws-schwestershops a')].map(a => a.textContent + ' ' + a.href).slice(0,2), worte: [...document.querySelectorAll('.yws-wort, .header-search-btn')].map(e => e.textContent.trim()) })`);
  await s.gehe(B + '/');
  await s.js(`document.querySelector('.header-search-input').value = 'Märklin 4335'; document.querySelector('.header-search-form').requestSubmit()`);
  await new Promise(r => setTimeout(r, 1000)); await s.ruhe();
  await zeig('Suche', `({ ort: location.pathname + location.search, treffer: document.querySelectorAll('.product-box').length })`);
  await klick('.account-menu-btn');
  await zeig('Konto', `(document.querySelector('.account-menu-dropdown.show, .offcanvas.show')?.innerText || 'zu').replace(/\\s+/g, ' ').slice(0, 90)`);
  if (w < 768) {
    await s.gehe(B + '/');
    await klick('.footer-column-toggle');
    await zeig('Fuß aufklappen', `[...document.querySelectorAll('.footer-main .footer-column-content.show')].map(e => e.innerText.replace(/\\s+/g, ' ').slice(0, 60))`);
  }
  // Artikel in den Korb, dann Kasse: Hinweis auch im schmalen Kassenkopf?
  await s.gehe(B + '/Maerklin-4335-Einheitsnebenbahnwagen-2.-Klasse-der-DB-rot/SW22126');
  await klick('.btn-buy');
  await s.gehe(B + '/checkout/register');
  await zeig('Kasse', `({ ort: location.pathname, kassenkopf: !!document.querySelector('.header-minimal'), urlaubImHtml: document.querySelectorAll('.yws-urlaub').length })`);
  console.log(w, 'Skriptfehler:', s.fehler.length ? s.fehler.join('|').slice(0, 300) : 'keine');
}
b.ende();
