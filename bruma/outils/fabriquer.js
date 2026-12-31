/* Recalcule les décors : node outils/fabriquer.js http://localhost:8765/bruma [échelle] [noms,…] [dossier] */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [url, s = '1', noms, dossier = path.join(__dirname, '../img')] = process.argv.slice(2);
  const b = await chromium.launch();
  const ouvrir = async () => { const p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(url + '/outils/decors.html'); await p.waitForFunction('window.pret'); return p; };
  const p0 = await ouvrir();
  const file = noms ? noms.split(',') : await p0.evaluate('Object.keys(LISTE)');
  await Promise.all([p0, await ouvrir(), await ouvrir()].map(async (p) => {
    while (file.length) { const n = file.shift(), t = Date.now(); const d = await p.evaluate(([n, s]) => fabriquer(n, s), [n, +s]); fs.writeFileSync(`${dossier}/${n}.webp`, Buffer.from(d.split(',')[1], 'base64')); console.log(n, Date.now() - t, 'ms'); }
  }));
  await b.close();
})();
