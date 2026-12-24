/* Bildschirmfotos der anderen Shops, von /lager und dem Eisenbahn-Shop:  node dev/bilder.mjs <Ordner> */
import fs from 'node:fs';
import { starte } from './browser.mjs';

const ziel = process.argv[2] || '/tmp/yws-theme-bilder';
fs.mkdirSync(ziel, { recursive: true });
const seiten = { modellautos: 'http://modellautos.swmig.lan/', kunterbunt: 'http://kunterbunt.swmig.lan/', lager: 'http://eisenbahn.swmig.lan/lager', eisenbahn: 'http://eisenbahn.swmig.lan/' };
const b = await starte();
for (const [name, url] of Object.entries(seiten)) {
  for (const breite of [1280, 375]) {
    const s = await b.seite(breite);
    await s.gehe(url);
    await s.bild(`${ziel}/${name}-${breite}.png`, false);
    const info = await s.js(`({ breit: document.documentElement.scrollWidth, css: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => new URL(l.href).pathname), js: [...document.querySelectorAll('script[src]')].map(l => new URL(l.src).pathname) })`);
    console.log(name, breite, JSON.stringify(info), s.fehler.length ? 'Fehler: ' + s.fehler.join(' | ').slice(0, 300) : '');
  }
}
b.ende();
