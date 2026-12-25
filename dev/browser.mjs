/*
 * Kleiner Helfer: unsichtbares Chrome auf dem Mac. Alle Adressen außer *.swmig.lan sind gesperrt,
 * damit beim Prüfen nichts vom Live-Shop oder aus dem Internet geladen wird.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export async function starte() {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'yws-theme-'));
  const prozess = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`,
    '--no-first-run', '--hide-scrollbars',
    // YWS_LIVE: nur für die Prüfung des Live-Shops, ohne Sperren und mit normaler Zertifikatsprüfung
    ...(process.env.YWS_LIVE ? [] : ['--host-resolver-rules=' + (process.env.YWS_REGELN || 'MAP * ~NOTFOUND, EXCLUDE *.swmig.lan, EXCLUDE 127.0.0.1')]),
    ...(process.env.YWS_REGELN ? ['--ignore-certificate-errors'] : [])],
    { stdio: ['ignore', 'ignore', 'pipe'] });
  const adresse = await new Promise((ok, nein) => {
    let text = '';
    prozess.stderr.on('data', d => { text += d; const m = text.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]); });
    prozess.on('exit', () => nein(new Error('Chrome beendet: ' + text)));
  });
  const ws = new WebSocket(adresse);
  await new Promise(ok => ws.addEventListener('open', ok, { once: true }));
  let nr = 0; const offen = new Map(); const hoerer = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && offen.has(m.id)) { const [ok, nein] = offen.get(m.id); offen.delete(m.id); m.error ? nein(new Error(m.error.message)) : ok(m.result); }
    else hoerer.forEach(h => h(m));
  });
  const sende = (method, params = {}, sessionId) => new Promise((ok, nein) => { offen.set(++nr, [ok, nein]); ws.send(JSON.stringify({ id: nr, method, params, sessionId })); });

  async function seite(breite, hoehe = 900) {
    const { browserContextId } = await sende('Target.createBrowserContext');
    const { targetId } = await sende('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await sende('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => sende(m, p, sessionId);
    const fehler = []; const kaputt = []; const anfragen = new Set(); let laufend = new Set(); let zuletzt = Date.now();
    hoerer.push(m => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Network.requestWillBeSent') { laufend.add(m.params.requestId); anfragen.add(m.params.request.url); zuletzt = Date.now(); }
      if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') { laufend.delete(m.params.requestId); zuletzt = Date.now(); }
      if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) kaputt.push(m.params.response.status + ' ' + m.params.response.url.slice(0, 140));
      if (m.method === 'Runtime.exceptionThrown') fehler.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    });
    await s('Page.enable'); await s('Runtime.enable'); await s('Network.enable');
    const handy = breite < 768;
    await s('Emulation.setDeviceMetricsOverride', { width: breite, height: hoehe, deviceScaleFactor: 1, mobile: handy });
    if (handy) await s('Emulation.setTouchEmulationEnabled', { enabled: true });
    const js = async (ausdruck) => {
      const r = await s('Runtime.evaluate', { expression: ausdruck, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    // Wartet auf einen Zustand: Seite fertig und 500 ms keine offene Anfrage.
    const ruhe = async () => {
      const ende = Date.now() + (process.env.YWS_LIVE ? 10000 : 60000);
      for (;;) {
        await new Promise(r => setTimeout(r, 100));
        if (!laufend.size && Date.now() - zuletzt > 500 && await js('document.readyState === "complete"').catch(() => false)) return;
        if (Date.now() > ende) return;
      }
    };
    return {
      s, js, ruhe, fehler, anfragen, kaputt,
      // Anfragen an einen Rechnernamen lokal mit 302 auf eine andere Adresse beantworten
      async umleiten(name, ziel) {
        hoerer.push(m => {
          if (m.sessionId !== sessionId || m.method !== 'Fetch.requestPaused') return;
          const u = new URL(m.params.request.url);
          s('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 302, responseHeaders: [{ name: 'Location', value: ziel + u.pathname + u.search }] }).catch(() => {});
        });
        await s('Fetch.enable', { patterns: [{ urlPattern: `*://${name}/*` }] });
      },
      async gehe(url) { laufend = new Set(); const r = await s('Page.navigate', { url }); if (r.errorText) throw new Error(url + ': ' + r.errorText); zuletzt = Date.now(); await ruhe(); },
      async bild(datei, ganz = true) {
        const r = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: ganz });
        fs.writeFileSync(datei, Buffer.from(r.data, 'base64'));
      },
    };
  }
  return { seite, ende: () => { prozess.kill(); } };
}
