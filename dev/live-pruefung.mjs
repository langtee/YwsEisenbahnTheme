// Schritt 8 auf dem Live-Shop, von außen:  YWS_LIVE=1 node dev/live-pruefung.mjs <Ordner> [paypal-vorher]
// Legt einen Artikel in den Warenkorb und entfernt ihn wieder. Füllt kein Formular aus, bestellt nichts,
// klickt nie auf PayPal. Cookie-Banner: nur das technisch Nötige.
import fs from 'node:fs';
import { starte } from './browser.mjs';

const [ZIEL, MODUS] = process.argv.slice(2);
fs.mkdirSync(ZIEL, { recursive: true });
const B = 'https://www.modelleisenbahn-langner.de';
const schlaf = ms => new Promise(r => setTimeout(r, ms));

for (const w of (process.env.BREITEN || '1280,390').split(',').map(Number)) {
  const b = await starte(); // je Breite ein eigener Browser: ein Tab im Hintergrund bleibt sonst stehen
  const s = await b.seite(w, 844);
  const warte = async (ms = 1200) => { await schlaf(ms); await s.ruhe(); };
  const banner = () => s.js(`document.querySelector('.js-cookie-permission-button button, .cookie-permission-button button, .js-cookie-accept-essential-button')?.click()`);
  const geh = async url => { await s.gehe(url); await warte(400); await banner(); await warte(400); };
  const zeig = async name => console.log(w, name, await s.js(`(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } await new Promise(r => setTimeout(r, 700)); scrollTo(0, 0); await document.fonts.ready;
      return JSON.stringify({ ort: location.pathname.slice(0, 45), lang: document.documentElement.lang, h1: document.querySelector('h1')?.innerText.trim().slice(0, 45), karten: document.querySelectorAll('.product-box').length, breit: document.documentElement.scrollWidth,
      bildFehlt: [...document.images].filter(i => i.getClientRects().length && i.complete && !i.naturalWidth).map(i => i.src.slice(-50)).slice(0, 3),
      schriften: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replaceAll('"', '')))].join(','),
      textschlüssel: (document.body.innerText.match(/ywsTheme\\.[\\w.]+/g) || []).slice(0, 3) }); })()`));
  // PayPal lädt nachträglich: bis zu 15 s auf einen sichtbaren Knopf-Rahmen warten
  const paypal = async name => {
    const lies = () => s.js(`JSON.stringify({ knopf: [...document.querySelectorAll('iframe')].filter(f => /paypal/i.test(f.src + f.title + f.name) && f.getBoundingClientRect().height > 20 && f.getBoundingClientRect().width > 80).map(f => Math.round(f.getBoundingClientRect().width) + 'x' + Math.round(f.getBoundingClientRect().height)),
      platz: document.querySelectorAll('[data-swag-paypal-express-checkout], [data-swag-pay-pal-express-checkout], .swag-paypal-ecs, .swag-paypal-ecs-button, [class*="swag-paypal"], [data-swag-paypal-ecs]').length,
      rate: document.querySelectorAll('[data-swag-paypal-installment-banner]').length,
      kaufknopf: Math.round(document.querySelector('.btn-buy, .begin-checkout-btn')?.getBoundingClientRect().width || 0) })`);
    let r = await lies();
    for (let i = 0; i < 30 && JSON.parse(r).knopf.length === 0; i++) { await schlaf(500); r = await lies(); }
    console.log(w, 'PayPal', name, r);
  };

  if (MODUS === 'paypal-vorher') {
    await geh(B + '/LoksWagen/');
    const a = await s.js(`[...document.querySelectorAll('.product-box')].find(k => k.querySelector('.btn-buy'))?.querySelector('a.product-name')?.href`);
    fs.writeFileSync(`${ZIEL}/artikel.txt`, a);
    await geh(a); await paypal('Artikel'); await s.bild(`${ZIEL}/vorher-artikel-${w}.png`, false);
    b.ende(); continue;
  }

  await geh(B + '/'); await zeig('Startseite');
  console.log(w, 'Spuren/Bereiche/Neu:', await s.js(`[document.querySelectorAll('.yws-spuren a').length, document.querySelectorAll('.yws-kacheln a').length, document.querySelectorAll('.yws-neu-karte').length].join(' / ')`), '| Logo:', await s.js(`document.querySelector('.header-logo-main img')?.getAttribute('src')?.match(/yws-eisenbahn[\\w-]*\\.\\w+/)?.[0] || 'fremd'`), '| alte Kacheln:', await s.js(`document.querySelectorAll('[class^="partnerShopBlock"]').length`));
  await s.bild(`${ZIEL}/start-${w}.png`, false); await s.bild(`${ZIEL}/start-ganz-${w}.png`);
  console.log(w, 'Fußzeile:', await s.js(`JSON.stringify([...document.querySelectorAll('footer a, footer button')].map(a => a.innerText.trim()).filter(t => /Impressum|AGB|Widerruf|Kontakt|Datenschutz|widerrufen/i.test(t)))`));

  await geh(B + '/LoksWagen/'); await zeig('Kategorie');
  console.log(w, 'Reiter:', await s.js(`document.querySelectorAll('.yws-reiter a').length`));
  await s.bild(`${ZIEL}/kategorie-${w}.png`, false);
  console.log(w, 'Filter gewählt:', await s.js(`(() => { const k = document.querySelector('.filter-multi-select-checkbox'); if (!k) return 'kein Filter'; k.click(); return k.dataset.label || k.id; })()`)); await warte(1500); await zeig('gefiltert');

  await geh(B + '/');
  await s.js(`(() => { const i = document.querySelector('.header-search-input'); i.focus(); i.value = 'Arnold'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await warte(2000);
  console.log(w, 'Suchvorschläge:', await s.js(`document.querySelectorAll('.search-suggest-product, .search-suggest-product-link').length`));
  await s.js(`document.querySelector('.header-search-form').requestSubmit()`); await warte(2000); await zeig('Suche');

  await geh(fs.readFileSync(`${ZIEL}/artikel.txt`, 'utf8')); await zeig('Artikel');
  console.log(w, 'Zustandsangaben:', await s.js(`JSON.stringify([...document.querySelectorAll('.yws-artikelkopf .yws-merkmale li')].map(l => l.innerText))`), '| Preis:', await s.js(`document.querySelector('.product-detail-price')?.innerText.trim()`), '| Kaufknopf:', await s.js(`document.querySelector('.btn-buy')?.innerText.trim()`));
  await paypal('Artikel'); await s.bild(`${ZIEL}/artikel-${w}.png`);
  await s.js(`document.querySelector('.btn-buy').click()`); await warte(2500);
  console.log(w, 'seitlicher Warenkorb, Artikel:', await s.js(`document.querySelectorAll('.offcanvas.show .line-item-product').length`));
  await paypal('seitlicher Warenkorb'); await s.bild(`${ZIEL}/korb-seitlich-${w}.png`, false);

  await geh(B + '/checkout/cart'); await zeig('Warenkorb');
  console.log(w, 'Summen:', await s.js(`document.querySelector('.checkout-aside-summary-list, .checkout-aside-summary')?.innerText.replace(/\\s+/g, ' ').slice(0, 260)`));
  await paypal('Warenkorb'); await s.bild(`${ZIEL}/warenkorb-${w}.png`);
  console.log(w, 'Menge:', await s.js(`(() => { const e = document.querySelector('.line-item-quantity-group input, select[name="quantity"], .js-offcanvas-cart-change-quantity, input[name="quantity"]'); if (!e) return 'kein Mengenfeld (Einzelstück)'; e.form?.requestSubmit(); return 'neu gesendet'; })()`)); await warte(2000);

  // Kasse nur ansehen: das Adressformular, nichts ausfüllen, nichts absenden
  await geh(B + '/checkout/register'); await zeig('Kasse (Adressformular)');
  console.log(w, 'Formular da:', await s.js(`!!document.querySelector('form.register-form, form[action*="/account/register"]')`), '| Login da:', await s.js(`!!document.querySelector('form[action*="/account/login"]')`));
  await s.bild(`${ZIEL}/kasse-${w}.png`, false);

  for (const sp of ['en', 'es']) {
    await geh(`${B}/${sp}`); await zeig('Start ' + sp);
    console.log(w, sp, 'Flaggen:', await s.js(`(async () => { const u = [...document.querySelectorAll('.language-flag')].map(e => getComputedStyle(e).backgroundImage.match(/url\\("(.+)"\\)/)?.[1]).filter(Boolean); const x = [...new Set(u)]; return JSON.stringify(await Promise.all(x.map(async a => a.split('/').pop() + ':' + (await fetch(a)).status))); })()`),
      '| Menü-Höhe:', await s.js(`Math.round(document.querySelector('.main-navigation-menu')?.getBoundingClientRect().height || 0)`), '| Überschriften:', await s.js(`JSON.stringify([...document.querySelectorAll('h2')].map(h => h.innerText.trim()).slice(0, 2))`));
    await s.bild(`${ZIEL}/start-${sp}-${w}.png`, false);
  }
  // Sprachwahl selbst benutzen: zurück auf Deutsch
  await s.js(`(() => { const o = [...document.querySelectorAll('.language-form .top-bar-list-item, .language-form .dropdown-item')].find(e => /Deutsch/.test(e.innerText)); (o?.querySelector('input') || o)?.click(); })()`); await warte(3000);
  console.log(w, 'nach Sprachwahl Deutsch:', await s.js(`location.pathname + ' ' + document.documentElement.lang`));

  await geh(B + '/checkout/cart');
  for (let i = 0; i < 5 && await s.js(`!!document.querySelector('.line-item-remove-button')`); i++) { await s.js(`document.querySelector('.line-item-remove-button').click()`); await warte(2500); }
  console.log(w, 'Warenkorb nach dem Leeren:', await s.js(`document.querySelectorAll('.line-item-product').length`), 'Artikel');
  console.log(w, 'Antworten ab 400:', JSON.stringify([...new Set(s.kaputt)].slice(0, 8)));
  console.log(w, 'Skriptfehler:', s.fehler.length ? [...new Set(s.fehler)].join(' | ').slice(0, 400) : 'keine');
  b.ende();
}
process.exit(0);
