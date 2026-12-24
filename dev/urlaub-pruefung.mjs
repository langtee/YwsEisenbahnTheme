/*
 * Prüft den Urlaubshinweis für die Tage davor, während und danach, mit verstellter Browser-Uhr.
 * Vorher auf der VM setzen (Testdatum 12.03.2027 bis 14.04.2027):
 *   bin/console system:config:set -j YwsEisenbahnTheme.config.urlaubAktiv true
 *   bin/console system:config:set YwsEisenbahnTheme.config.urlaubVon 2027-03-12   (ebenso urlaubBis 2027-04-14)
 */
import { starte } from './browser.mjs';
const B = 'http://eisenbahn.swmig.lan';
const FAELLE = [['2027-03-11T23:59:00+01:00', false, 'Vortag 23:59'], ['2027-03-12T00:01:00+01:00', true, 'erster Tag 00:01'],
  ['2027-04-01T12:00:00+02:00', true, 'mittendrin'], ['2027-04-14T23:59:00+02:00', true, 'letzter Tag 23:59'], ['2027-04-15T00:01:00+02:00', false, 'Tag danach 00:01']];
const b = await starte();
let rot = 0;
for (const [zeit, soll, name] of FAELLE) {
  // Browser in einer anderen Zeitzone: entscheiden muss trotzdem Berlin
  const s = await b.seite(390, 844);
  await s.s('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await s.s('Page.addScriptToEvaluateOnNewDocument', { source: `{ const Echt = Date; const jetzt = Echt.parse('${zeit}'); window.Date = class extends Echt { constructor(...a) { super(...(a.length ? a : [jetzt])); } static now() { return jetzt; } }; }` });
  for (const pfad of ['/', '/en', '/es', '/checkout/register']) {
    // Die Kasse gibt es nur mit gefülltem Warenkorb, sonst leitet Shopware um
    await s.gehe(B + pfad);
    const i = await s.js(`(() => { const e = document.querySelector('.yws-urlaub'); return e ? { sichtbar: e.getBoundingClientRect().height > 0, text: e.innerText.replace(/\\s+/g, ' ').trim() } : null; })()`);
    const ok = i && i.sichtbar === soll;
    if (!ok) rot++;
    console.log(ok ? 'ok ' : 'ROT', name, pfad, i ? (i.sichtbar ? 'sichtbar: ' + i.text.slice(0, 70) : 'versteckt') : 'nicht in der Seite');
  }
  if (process.argv[2] && name === 'mittendrin') { await s.gehe(B + '/'); await s.bild(`${process.argv[2]}/8-urlaubshinweis-390.png`, false); }
}
b.ende();
console.log(rot ? rot + ' rot' : 'alles grün');
