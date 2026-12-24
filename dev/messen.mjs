/* Misst Kopf, Menü und Mengenfeld und sucht nach kalten Grautönen. */
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan';
const b = await starte();
const GRAU = `(() => { const kalt = c => { const m = c.match(/rgba?\\((\\d+), (\\d+), (\\d+)(?:, ([\\d.]+))?/); if (!m || m[4] === '0') return false; const [r,g,bl] = [+m[1],+m[2],+m[3]]; return bl >= r && !(r > 250 && g > 250 && bl > 250) && !(r === 0 && g === 0 && bl === 0) && Math.abs(r - bl) < 45 && !(g > r + 15); };
  const treffer = {}; for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || ['path','use','g','defs'].includes(e.tagName)) continue; const c = getComputedStyle(e);
    for (const [was, wert] of [['grund', c.backgroundColor], ['text', e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) ? c.color : ''], ['rand', c.borderTopWidth !== '0px' && c.borderTopStyle !== 'none' ? c.borderTopColor : '']]) if (wert && kalt(wert)) treffer[was + ' ' + wert + ' ' + e.tagName + '.' + [...e.classList].slice(0,3).join('.')] = 1; }
  return Object.keys(treffer).slice(0, 14); })()`;
const rechtecke = `(q) => [...document.querySelectorAll(q)].map(e => e.getBoundingClientRect()).filter(r => r.width)`;
for (const w of [1280, 390, 375]) {
  const s = await b.seite(w, 844);
  await s.gehe(B + '/LoksWagen/');
  console.log(w, await s.js(`(() => { const r = ${rechtecke};
    const zeilen = new Set(r('.main-navigation-menu-list > li').map(x => Math.round(x.y))).size;
    const k = r('.header-main')[0], l = r('.header-logo-main-img')[0], n = r('.nav-main')[0];
    return JSON.stringify({ menueZeilen: zeilen, menueBreite: Math.round(r('.main-navigation-menu-list > li').reduce((a, x) => a + x.width, 0)), logoOben: Math.round(l.y - (document.querySelector('.top-bar').getBoundingClientRect().height)), logoUnten: Math.round(n.y - l.bottom),
      knoepfe: r('.header-main .header-actions-btn').map(x => Math.round(x.x) + ',' + Math.round(x.y) + ' ' + Math.round(x.width) + 'x' + Math.round(x.height)), suche: r('.header-search-form').map(x => Math.round(x.y) + ' b' + Math.round(x.width)), logo: Math.round(l.y) + ' b' + Math.round(l.width), breit: document.documentElement.scrollWidth }); })()`));
  console.log(w, 'Grau Kategorie', JSON.stringify(await s.js(GRAU)));
  await s.gehe(B + '/Maerklin-4335-Einheitsnebenbahnwagen-2.-Klasse-der-DB-rot/SW22126');
  console.log(w, 'Grau Artikel', JSON.stringify(await s.js(GRAU)), await s.js(`getComputedStyle(document.querySelector('.quantity-selector-group-input, input[type=number]')).fontVariantNumeric`));
  await s.js(`[...document.querySelectorAll('.btn-buy')].find(e => e.getBoundingClientRect().width).click()`);
  await new Promise(r => setTimeout(r, 800)); await s.ruhe();
  console.log(w, 'Grau Seitenwagen', JSON.stringify(await s.js(GRAU)));
  await s.gehe(B + '/checkout/cart');
  console.log(w, 'Grau Warenkorb', JSON.stringify(await s.js(GRAU)), 'Zahl', await s.js(`(() => { const r = document.querySelector('.header-cart-badge').getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); })()`));
}
b.ende();
