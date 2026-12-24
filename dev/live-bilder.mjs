// Startseiten der drei Live-Shops als Bild:  YWS_LIVE=1 node dev/live-bilder.mjs <Ordner> <Vorsatz>
import fs from 'node:fs';
import { starte } from './browser.mjs';
const [ZIEL, VOR] = process.argv.slice(2);
fs.mkdirSync(ZIEL, { recursive: true });
const b = await starte();
for (const [kurz, host] of [['eisenbahn', 'www.modelleisenbahn-langner.de'], ['modellautos', 'www.modellautos-langner.de'], ['puppen', 'www.puppen-kunterbunt.de']]) {
  for (const w of [1280, 390]) {
    const s = await b.seite(w, 844);
    await s.gehe(`https://${host}/`);
    await s.js(`document.querySelector('.js-cookie-permission-button button, .cookie-permission-button button, .js-cookie-accept-essential-button')?.click()`);
    await new Promise(r => setTimeout(r, 1500)); await s.ruhe();
    await s.bild(`${ZIEL}/${VOR}-${kurz}-${w}.png`, false);
    console.log(VOR, kurz, w, 'Urlaubstext sichtbar:', await s.js(`!!document.querySelector('.awayInfo')?.getClientRects().length`), 'Skriptfehler:', s.fehler.length);
  }
}
b.ende();
