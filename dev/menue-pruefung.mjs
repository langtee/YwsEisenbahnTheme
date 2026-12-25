// Alle Aufklappmenüs im Kopf mit echtem Mausklick: Sprache, Konto, Suche, Hauptmenü, seitlicher Warenkorb.
//   Live:     YWS_LIVE=1 node dev/menue-pruefung.mjs <Bilderordner>
//   Test-VM:  node dev/menue-pruefung.mjs <Bilderordner>
// Je Menü: jeder sichtbare Eintrag muss an seiner Stelle oben liegen, ein Eintrag wird angeklickt, ein
// Bildschirmfoto entsteht (ansehen!). Dazu: Symbole der Kopf-Knöpfe in Ruhe, bei Maus, Tastatur, offen.
// Es wird nichts in den Warenkorb gelegt, kein Formular abgeschickt, kein Konto angelegt.
import fs from 'node:fs';
import { kopf, BASIS } from './kopf.mjs';

const ZIEL = process.argv[2];
if (!ZIEL) { console.error('Bilderordner fehlt.'); process.exit(2); }
fs.mkdirSync(ZIEL, { recursive: true });
let fehler = 0;
const pruefe = (ok, text) => { if (!ok) fehler++; console.log(ok ? 'ok    ' : 'FEHLER', text); };

// Kontrast einer Schriftfarbe gegen eine Grundfarbe (beide als rgb()-Text)
const KONTRAST = (a, b) => `((a, b) => { const h = c => { const [r, g, bl] = c.match(/[\\d.]+/g).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * bl; };
  const x = h(a), y = h(b); return Math.round((Math.max(x, y) + .05) / (Math.min(x, y) + .05) * 10) / 10; })(${a}, ${b})`;
const symbol = (k, sel) => k.s.js(`(() => { const e = ${k.sichtbar(sel)}; const i = e?.querySelector('.icon'); if (!i) return null;
  const teil = i.querySelector('use, path'); const fill = teil ? getComputedStyle(teil).fill : ''; const farbe = /^rgb/.test(fill) ? fill : getComputedStyle(i).color;
  return ${KONTRAST('farbe', `getComputedStyle(document.querySelector('.header-main')).backgroundColor`)}; })()`);

for (const w of (process.env.BREITEN || '1024,1280,1440,1920,390').split(',').map(Number)) {
  const k = await kopf(w);
  const { s } = k;
  const start = async () => { await s.s('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: k.handy }); await k.geh(BASIS + '/'); };

  // Alle sichtbaren Einträge eines offenen Menüs: liegt an ihrer Stelle wirklich der Eintrag oben?
  const eintraege = async (name, liste, wahl) => {
    await s.ruhe();
    const erster = `[...document.querySelectorAll(${JSON.stringify(liste)})].flatMap(p => [...p.querySelectorAll(${JSON.stringify(wahl)})]).find(e => e.getClientRects()[0]?.width > 1)`;
    await k.stelle(erster); // wartet, bis die Animation steht
    const r = await s.js(`(() => { const alle = [...document.querySelectorAll(${JSON.stringify(liste)})].flatMap(p => [...p.querySelectorAll(${JSON.stringify(wahl)})]).filter(e => e.getClientRects()[0]?.width > 1 && getComputedStyle(e).visibility !== 'hidden');
      const verdeckt = [];
      for (const e of alle) { let q = e.getClientRects()[0]; if (q.bottom > innerHeight || q.top < 0) { e.scrollIntoView({ block: 'center' }); q = e.getClientRects()[0]; }
        const h = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); if (!h || !e.contains(h)) verdeckt.push((e.innerText || e.title || '').trim().slice(0, 30)); }
      scrollTo(0, 0); return { n: alle.length, verdeckt: verdeckt.length, beispiele: verdeckt.slice(0, 3) }; })()`);
    await s.bild(`${ZIEL}/${name}-${w}.png`, false);
    pruefe(r.n > 0 && !r.verdeckt, `${w} ${name}: ${r.n} Einträge, verdeckt ${r.verdeckt}${r.verdeckt ? ' ' + JSON.stringify(r.beispiele) : ''}`);
    pruefe(!(await k.zuBreit()), `${w} ${name}: kein Seitwärts-Scrollen`);
  };
  const waehle = async (name, ausdruck, danach) => {
    const r = await k.klick(ausdruck);
    pruefe(r === 'ok' && await k.warte(danach), `${w} ${name}: Klick auf Eintrag (${r})`);
    await s.ruhe();
  };

  // 1. Symbole der Kopf-Knöpfe in Ruhe, bei Maus und bei Tastaturfokus
  await start();
  await s.s('DOM.enable'); await s.s('CSS.enable');
  for (const [name, sel] of [['Konto', '.header-main .account-menu-btn'], ['Warenkorb', '.header-main .header-cart-btn'], ['Menü-Knopf', '.header-main .nav-main-toggle-btn']]) {
    const p = await k.stelle(k.sichtbar(sel));
    if (!p) { pruefe(name === 'Menü-Knopf', `${w} Symbol ${name}: nicht sichtbar${name === 'Menü-Knopf' ? ' (erwartet am PC)' : ''}`); continue; }
    await k.maus([1, 500], 'nur bewegen');
    const ruhe = await symbol(k, sel);
    await k.maus(p, 'nur bewegen'); await k.warte(`${k.sichtbar(sel)}.matches(':hover')`);
    const hover = await symbol(k, sel);
    await s.bild(`${ZIEL}/symbol-hover-${name}-${w}.png`, false);
    await k.maus([1, 500], 'nur bewegen');
    const { root } = await s.s('DOM.getDocument', {});
    const { nodeIds } = await s.s('DOM.querySelectorAll', { nodeId: root.nodeId, selector: sel });
    for (const nodeId of nodeIds) await s.s('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['focus', 'focus-visible'] });
    const fokus = await symbol(k, sel);
    for (const nodeId of nodeIds) await s.s('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
    pruefe([ruhe, hover, fokus].every(v => v >= 3), `${w} Symbol ${name}: Kontrast Ruhe ${ruhe}, Maus ${hover}, Tastatur ${fokus} (mindestens 3)`);
  }

  // 2. Sprache
  await start();
  let stand = await k.oeffneSprache();
  if (stand !== 'ok') pruefe(false, `${w} Sprache: ${stand}`);
  else { await eintraege('sprache', k.sprachListe, '.dropdown-item'); await waehle('Sprache', k.sprachEintrag('English'), `document.documentElement.lang === 'en-GB' && document.readyState === 'complete'`); await k.oeffneSprache(); await waehle('Sprache zurück', k.sprachEintrag('Deutsch'), `document.documentElement.lang === 'de-DE'`); }

  // 3. Konto: Menü offen, Symbol muss dabei sichtbar bleiben
  await start();
  let r = await k.klick(k.sichtbar('.header-main .account-menu-btn'));
  const konto = '.account-menu-dropdown.show, .header-main .dropdown-menu.show, .offcanvas.show';
  if (r !== 'ok' || !(await k.warte(`!!${k.sichtbar(konto)}`))) pruefe(false, `${w} Konto: öffnet nicht (${r})`);
  else {
    await eintraege('konto', konto, 'a, button');
    if (!k.handy) { const v = await symbol(k, '.header-main .account-menu-btn'); pruefe(v >= 3, `${w} Konto offen: Symbol-Kontrast ${v} (mindestens 3)`); }
    await waehle('Konto', `[...document.querySelectorAll(${JSON.stringify(konto)})].flatMap(p => [...p.querySelectorAll('a[href*="/account"]')]).find(e => e.getClientRects()[0])`, `location.pathname.includes('/account')`);
  }

  // 4. Suche
  await start();
  r = await k.klick(k.sichtbar('.header-search-input'));
  await s.s('Input.insertText', { text: 'Arnold' });
  if (r !== 'ok' || !(await k.warte(`!!document.querySelector('.search-suggest-total-count')?.getClientRects()[0]`))) pruefe(false, `${w} Suche: keine Vorschläge (${r})`);
  else {
    await eintraege('suche', '.search-suggest', 'a');
    const v = await s.js(`(() => { const e = document.querySelector('.search-suggest-total-count'); return ${KONTRAST('getComputedStyle(e).color', `'rgb(255, 255, 255)'`)}; })()`);
    pruefe(v >= 4.5, `${w} Suche: „… Ergebnisse“ Kontrast ${v} (mindestens 4,5)`);
    await waehle('Suche', k.sichtbar('.search-suggest a.search-suggest-product-link'), `!!document.querySelector('.is-ctl-product')`);
  }

  // 5. Hauptmenü: am PC mit der Maus darüber, am Handy über den Menü-Knopf
  await start();
  if (k.handy) {
    r = await k.klick(k.sichtbar('.header-main .nav-main-toggle-btn'));
    if (r !== 'ok' || !(await k.warte(`!!${k.sichtbar('.offcanvas.show .navigation-offcanvas-link')}`))) pruefe(false, `${w} Hauptmenü: öffnet nicht (${r})`);
    else { await eintraege('hauptmenue', '.offcanvas.show', 'a'); await waehle('Hauptmenü', `[...document.querySelectorAll('.offcanvas.show a.navigation-offcanvas-link')].find(e => !e.matches('.js-navigation-offcanvas-link'))`, `location.pathname !== '/' && !document.querySelector('.offcanvas.show')`); }
  } else {
    await s.s('Emulation.setDeviceMetricsOverride', { width: w, height: 2600, deviceScaleFactor: 1, mobile: false }); // das Menü ist länger als ein Bildschirm
    const p = await k.stelle(k.sichtbar('.nav-main .main-navigation-link'));
    await k.maus([1, 700], 'nur bewegen'); await k.maus(p, 'nur bewegen');
    const liste = '.navigation-flyout-category-link, .navigation-flyout-content';
    if (!(await k.warte(`[...document.querySelectorAll('.navigation-flyout-content a')].some(e => e.getClientRects()[0] && getComputedStyle(e).visibility === 'visible')`))) pruefe(false, `${w} Hauptmenü: öffnet nicht`);
    else { await eintraege('hauptmenue', liste, 'a'); await k.maus(p, 'nur bewegen'); await waehle('Hauptmenü', `[...document.querySelectorAll('.navigation-flyout-category-link a, a.navigation-flyout-category-link')].find(e => e.getClientRects()[0] && getComputedStyle(e).visibility === 'visible' && /Zur Kategorie/.test(e.innerText))`, `location.pathname !== '/'`); }
  }

  // 6. Seitlicher Warenkorb (leer: nur die Wege)
  await start();
  r = await k.klick(k.sichtbar('.header-main .header-cart-btn'));
  if (r !== 'ok' || !(await k.warte(`!!${k.sichtbar('.offcanvas.show a[href*="/checkout/cart"]')}`))) pruefe(false, `${w} Warenkorb: öffnet nicht (${r})`);
  else { await eintraege('warenkorb', '.offcanvas.show', 'a:not(.disabled), button:not([disabled])'); await waehle('Warenkorb', k.sichtbar('.offcanvas.show a[href*="/checkout/cart"]'), `location.pathname.endsWith('/checkout/cart')`); }

  pruefe(!s.fehler.length, `${w} Skriptfehler: ${[...new Set(s.fehler)].join(' | ').slice(0, 200) || 'keine'}`);
  k.b.ende();
}
console.log(fehler ? `${fehler} Fehler` : 'Alles bestanden');
process.exit(fehler ? 1 : 0);
