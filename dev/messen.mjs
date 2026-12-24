/* Misst Kartenabstand (Foto–Titel), die linke/rechte Linie und den Rest unter dem Fuß:  node dev/messen.mjs */
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan';
const SEITEN = ['/', '/LoksWagen/', '/search?search=Arnold', '/Buch-55-Schuco-Piccolo/SW14731', '/Maerklin-36242/SW10016'];
const b = await starte();
const s = await b.seite(1280);
for (const w of [1280, 1440, 1920, 375]) {
  await s.s('Emulation.setDeviceMetricsOverride', { width: w, height: w < 768 ? 812 : 900, deviceScaleFactor: 1, mobile: w < 768 });
  for (const p of SEITEN) {
    await s.gehe(B + p);
    console.log(w, p, await s.js(`(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); }
      await new Promise(r => setTimeout(r, 600));
      const sichtbar = e => e && e.getClientRects().length && e.getBoundingClientRect().width > 0;
      const r = q => [...document.querySelectorAll(q)].find(sichtbar)?.getBoundingClientRect();
      const abstaende = [...document.querySelectorAll('.product-box')].filter(sichtbar).map(k => {
        const bild = k.querySelector('.product-image-wrapper'), titel = k.querySelector('.product-name');
        return bild && titel ? Math.round(titel.getBoundingClientRect().top - bild.getBoundingClientRect().bottom) : null; }).filter(x => x !== null);
      const linie = x => x ? Math.round(x.left) + '-' + Math.round(x.right) : null;
      const rest = () => Math.round(document.documentElement.scrollHeight - (document.querySelector('.footer-main, .footer-minimal').closest('footer') || document.querySelector('.footer-main')).getBoundingClientRect().bottom - scrollY);
      const vorher = { rest: rest(), bodyUnten: document.body.style.paddingBottom };
      document.querySelector('.js-cookie-permission-button button, .js-cookie-accept-essential-button, .cookie-permission-button button')?.click();
      document.querySelector('.cookie-permission-container')?.style.setProperty('display', 'none');
      await new Promise(r => setTimeout(r, 300));
      return JSON.stringify({ abstand: [...new Set(abstaende)], logo: linie(r('.header-logo-main')), korb: linie(r('.header-cart')), menue: linie(r('.main-navigation-link')), h2: linie(r('.yws-start h2')), kacheln: linie(r('.yws-kacheln')), heldText: linie(r('.yws-held-text')), mitCookie: vorher, restDanach: rest(), bodyDanach: document.body.style.paddingBottom });
    })()`));
    await s.s('Network.clearBrowserCookies');
  }
}
b.ende();
