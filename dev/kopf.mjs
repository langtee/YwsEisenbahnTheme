/*
 * Gemeinsame Helfer für die Prüfungen am Kopf der Seite (menue-pruefung.mjs, live-sprache.mjs).
 * Geklickt wird nur mit echten Mausereignissen. Ein Eintrag zählt erst als sichtbar, wenn an seiner
 * Stelle wirklich er selbst oben liegt (elementFromPoint). Klicks per Skript (element.click()) treffen
 * auch abgeschnittene Menüs und haben deshalb den Fehler von 1.0.1 nicht gezeigt.
 */
import { starte } from './browser.mjs';

export const LIVE = !!process.env.YWS_LIVE;
export const BASIS = process.env.BASIS || (LIVE ? 'https://www.modelleisenbahn-langner.de' : 'http://eisenbahn.swmig.lan');
const schlaf = ms => new Promise(r => setTimeout(r, ms));

export async function kopf(breite, hoehe = 900) {
  const b = await starte(); // je Breite ein eigener Browser: ein Tab im Hintergrund bleibt sonst stehen
  const s = await b.seite(breite, hoehe);
  const handy = breite < 768;

  // Die VM kennt noch die Live-Adresse als Domain und leitet beim Sprachwechsel dorthin. Diese Anfragen
  // beantwortet der Browser selbst mit einer Umleitung zurück zur VM, sie verlassen den Mac nicht.
  if (!LIVE) await s.umleiten('www.modelleisenbahn-langner.de', BASIS);

  // Wartet auf einen Zustand, nie nur auf eine feste Zeit
  const warte = async (ausdruck, ms = 15000) => {
    const ende = Date.now() + ms;
    while (!(await s.js(ausdruck).catch(() => false))) {
      if (Date.now() > ende) return false;
      await schlaf(100);
    }
    return true;
  };
  // Stelle eines sichtbaren Elements, erst wenn sie sich nicht mehr bewegt (Aufklapp-Animationen)
  const stelle = async ausdruck => {
    let alt = null;
    for (let i = 0; i < 50; i++) {
      const p = await s.js(`(() => { const e = ${ausdruck}; if (!e) return null; let r = e.getClientRects()[0]; if (!r || !r.width) return null;
        if (r.bottom > innerHeight || r.top < 0) { e.scrollIntoView({ block: 'center' }); r = e.getClientRects()[0]; }
        return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`).catch(() => null);
      if (p && alt && p[0] === alt[0] && p[1] === alt[1]) return p;
      alt = p; await schlaf(150);
    }
    return alt;
  };
  const sichtbar = sel => `[...document.querySelectorAll(${JSON.stringify(sel)})].find(x => x.getBoundingClientRect().width > 0 && getComputedStyle(x).visibility !== 'hidden')`;
  const maus = async (p, art = 'klick') => {
    // Am Handy antippen: Shopware hört dort auf Berührungen, ein Mausklick würde nur dem Link folgen
    if (handy && art === 'klick') {
      await s.s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] });
      await s.s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      return;
    }
    await s.s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1] });
    if (art === 'klick') for (const type of ['mousePressed', 'mouseReleased']) await s.s('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 });
  };
  const liegtOben = (ausdruck, p) => s.js(`(() => { const e = ${ausdruck}; const h = document.elementFromPoint(${p[0]}, ${p[1]}); return !!(e && h && e.contains(h)); })()`);
  // Echter Klick auf ein Element. Gibt 'ok', 'fehlt' oder 'verdeckt' zurück; verdeckt wird nicht geklickt.
  const klick = async (ausdruck) => {
    const p = await stelle(ausdruck);
    if (!p) return 'fehlt';
    if (!(await liegtOben(ausdruck, p))) return 'verdeckt';
    await maus(p); return 'ok';
  };
  const geh = async url => {
    await s.gehe(url);
    await s.js(`document.querySelector('.js-cookie-permission-button button, .cookie-permission-button button, .js-cookie-accept-essential-button')?.click()`);
    await warte(`!document.querySelector('.cookie-permission-container')?.getBoundingClientRect().height`, 3000);
  };
  const zuBreit = () => s.js(`document.documentElement.scrollWidth > ${breite}`);

  // Sprachwahl öffnen: am PC oben in der Leiste, am Handy im Menü
  const sprachKnopf = handy ? '.offcanvas.show .languages-menu .top-bar-nav-btn' : '.header-main .languages-menu .top-bar-nav-btn';
  const sprachListe = handy ? '.offcanvas.show .languages-menu .dropdown-menu.show' : '.header-main .languages-menu .dropdown-menu.show';
  const sprachEintrag = name => `[...document.querySelectorAll(${JSON.stringify(sprachListe + ' .dropdown-item')})].find(e => e.innerText.trim() === ${JSON.stringify(name)})`;
  const oeffneSprache = async () => {
    // nach dem Sprachwechsel bleibt das Menü am Handy offen, dann nicht noch einmal öffnen
    if (handy && !(await warte(`!!${sichtbar(sprachKnopf)}`, 2000))) {
      const m = await klick(sichtbar('.header-main .nav-main-toggle-btn'));
      if (m !== 'ok' || !(await warte(`!!${sichtbar(sprachKnopf)}`))) return 'Menü am Handy: ' + m;
    }
    const r = await klick(sichtbar(sprachKnopf));
    if (r !== 'ok') return 'Knopf ' + r;
    return (await warte(`!!${sichtbar(sprachListe)}`)) ? 'ok' : 'Liste öffnet nicht';
  };

  return { b, s, handy, warte, stelle, sichtbar, maus, liegtOben, klick, geh, zuBreit, sprachListe, sprachEintrag, oeffneSprache };
}
