/*
 * Prüft den Shop unter dem Tunnel-Namen, ohne den Tunnel:  node dev/tunnel-pruefung.mjs <name> <Bilderordner>
 * Ein kleiner https-Server auf dem Mac gibt wie der Tunnel alles mit diesem Host an die VM weiter. Jede andere
 * Adresse ist gesperrt und wird gemeldet. Legt Artikel in den Korb und wieder heraus, bestellt nichts.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';

const [NAME, ZIEL] = process.argv.slice(2);
if (!NAME || !ZIEL) { console.error('Aufruf: <name> <Bilderordner>'); process.exit(2); }
fs.mkdirSync(ZIEL, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yws-tls-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=' + NAME, '-keyout', tmp + '/k.pem', '-out', tmp + '/c.pem'], { stdio: 'ignore' });
const protokoll = [];
const server = https.createServer({ key: fs.readFileSync(tmp + '/k.pem'), cert: fs.readFileSync(tmp + '/c.pem') }, (ein, aus) => {
  const weiter = http.request({ host: 'eisenbahn.swmig.lan', port: 80, method: ein.method, path: ein.url, headers: { ...ein.headers, host: NAME } }, (a) => {
    protokoll.push({ m: ein.method, p: ein.url, s: a.statusCode });
    aus.writeHead(a.statusCode, a.headers); a.pipe(aus);
  });
  weiter.on('error', () => { aus.writeHead(502); aus.end(); });
  ein.pipe(weiter);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
process.env.YWS_REGELN = `MAP ${NAME} 127.0.0.1:${server.address().port}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`;
const { starte } = await import('./browser.mjs');
const B = 'https://' + NAME;
const b = await starte();
for (const w of [1280, 390]) {
  const s = await b.seite(w, 844);
  const warte = () => new Promise(r => setTimeout(r, 1200)).then(() => s.ruhe());
  const fremd = () => s.js(`[...new Set((document.documentElement.outerHTML.match(/(http:\\/\\/(?!www\\.w3\\.org|schema\\.org)|[a-z]+\\.swmig\\.lan)[^"'\\s<)]*/g) || []))].slice(0, 5)`);
  const zeig = async (name) => console.log(w, name, await s.js(`JSON.stringify({ ort: location.pathname + location.search.slice(0, 40), h1: document.querySelector('h1')?.innerText.trim().slice(0, 40), karten: document.querySelectorAll('.product-box').length, breit: document.documentElement.scrollWidth,
      bildFehlt: [...document.images].filter(i => i.getClientRects().length && i.complete && !i.naturalWidth).length, stile: document.styleSheets.length, schriften: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replaceAll('"', '')).filter((v, i, a) => a.indexOf(v) === i).join(',') })`), 'fremd:', JSON.stringify(await fremd()));
  await s.gehe(B + '/'); await warte();
  await s.js(`document.querySelector('.js-cookie-permission-button button, .cookie-permission-button button, .js-cookie-accept-essential-button')?.click()`); await warte();
  console.log(w, 'Cookie-Banner danach sichtbar:', await s.js(`!!document.querySelector('.cookie-permission-container')?.getClientRects().length`));
  console.log(w, 'Sprachwahl vorhanden:', await s.js(`!!document.querySelector('.languages-menu, .language-form, form[action*="/checkout/language"]')`));
  await zeig('Startseite'); await s.bild(`${ZIEL}/start-${w}.png`, false);
  await s.gehe(B + '/LoksWagen/'); await warte(); await zeig('Kategorie');
  console.log(w, 'Filter', await s.js(`(() => { const k = document.querySelector('.filter-multi-select-checkbox'); if (!k) return 'kein Filter'; k.click(); return k.dataset.label || k.id; })()`)); await warte(); await zeig('gefiltert');
  await s.gehe(B + '/'); await warte();
  await s.js(`(() => { const i = document.querySelector('.header-search-input'); i.focus(); i.value = 'Arnold'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await warte();
  console.log(w, 'Suchvorschläge:', await s.js(`document.querySelectorAll('.search-suggest-product, .search-suggest-product-link').length`));
  await s.js(`document.querySelector('.header-search-form').requestSubmit()`); await warte(); await zeig('Suche');
  const artikel = await s.js(`[...document.querySelectorAll('.product-box')].find(k => k.querySelector('.btn-buy'))?.querySelector('a.product-name')?.href`);
  await s.gehe(artikel); await warte(); await zeig('Artikel');
  await s.js(`document.querySelector('.btn-buy').click()`); await warte();
  console.log(w, 'im Korb:', await s.js(`document.querySelectorAll('.offcanvas.show .line-item-product').length`));
  await s.bild(`${ZIEL}/korb-seitlich-${w}.png`, false);
  await s.gehe(B + '/checkout/cart'); await warte(); await zeig('Warenkorb');
  console.log(w, 'Menge änderbar:', await s.js(`(() => { const e = document.querySelector('.line-item-quantity-group input, select[name="quantity"]'); if (!e) return 'nein'; e.value = e.value; e.form?.requestSubmit(); return 'ja'; })()`)); await warte();
  await s.js(`document.querySelector('.line-item-remove-button').click()`); await warte();
  console.log(w, 'nach Entfernen:', await s.js(`document.querySelectorAll('.line-item-product').length`));
  console.log(w, 'außerhalb des Namens angefragt:', JSON.stringify([...s.anfragen].filter(u => !u.startsWith(B + '/') && !u.startsWith('data:') && !u.startsWith('about:')).slice(0, 8)));
  console.log(w, 'Skriptfehler:', s.fehler.length ? [...new Set(s.fehler)].join(' | ').slice(0, 300) : 'keine');
}
console.log('POST:', JSON.stringify([...new Set(protokoll.filter(x => x.m !== 'GET').map(x => `${x.m} ${x.p.replace(/[0-9a-f]{32}/, '{id}')} ${x.s}`))]));
console.log('GET mit Fehler:', JSON.stringify([...new Set(protokoll.filter(x => x.m === 'GET' && x.s >= 400).map(x => `${x.p.slice(0, 70)} ${x.s}`))]));
console.log('Anfragen an die VM:', protokoll.length);
b.ende(); server.close(); fs.rmSync(tmp, { recursive: true, force: true });
