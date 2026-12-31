/* Photos macro des détails : node outils/macros.js http://localhost:8765/bruma */
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const V = {
  joint: { s: 3.3, fy: 4.0, ry: .32, rz: -.1, rx: .05, x: .02, liq: '#ff6a00', env: 1.05, h: 0, sol: .4 },
  base: { s: 4.2, fy: .42, ry: .55, rz: -.75, rx: -.95, env: .9, sol: .9, h: 0 },
  puce: { s: 4.4, fy: 2.85, ry: .2, rz: -.14, rx: -.12, seul: ['carte', 'chassis', 'batterie'], env: .7, sol: 1.4 },
  pod: { s: 3.2, fy: 4.55, ry: -.35, rz: .12, rx: .12, liq: '#ff6a00', env: 1.1, h: 0, sol: .4 },
};
(async () => { const b = await chromium.launch(); await Promise.all(Object.entries(V).map(async ([n, o]) => {
  const p = await b.newPage({ viewport: { width: 900, height: 900 } }); await p.goto(process.argv[2] + '/?studio'); await p.waitForFunction('window.__bruma');
  const d = await p.evaluate((o) => { __bruma.macro(o); return document.getElementById('scene').toDataURL('image/webp', .88); }, o); fs.writeFileSync(path.join(__dirname, `../img/macro-${n}.webp`), Buffer.from(d.split(',')[1], 'base64')); })); await b.close(); })();
