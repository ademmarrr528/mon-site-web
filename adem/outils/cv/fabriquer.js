/* Fabrique le CV en PDF (il faut Playwright : npm i playwright).
   node adem/outils/cv/fabriquer.js                         → adem/cv/cv-adem-marine.pdf, la version du site, sans téléphone
   node adem/outils/cv/fabriquer.js "06 …" mon-dossier/cv.pdf → une version avec téléphone, à garder hors du dépôt, qui est public */
const { chromium } = require('playwright'), path = require('path'), { pathToFileURL } = require('url'), { mkdirSync } = require('fs');
const [tel, sortie = path.join(__dirname, '../../cv/cv-adem-marine.pdf')] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), u = pathToFileURL(path.join(__dirname, 'cv.html'));
  if (tel) u.searchParams.set('tel', tel);
  await p.goto(u.href); await p.evaluate(() => document.fonts.ready);
  mkdirSync(path.dirname(sortie), { recursive: true });
  await p.pdf({ path: sortie, preferCSSPageSize: true, printBackground: true, tagged: true }); await b.close(); console.log(sortie);
})();
