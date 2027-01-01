/* Intro : le laser grave ADEM dans la dalle, la dalle casse, le logo reste. */
import { LETTRES } from './logo.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };

export function jouerIntro({ cible, pret, fin }) {
  const { gsap } = window, boite = document.getElementById('intro'), svg = document.getElementById('dalle'), num = boite.querySelector('.intro__num'), cv = document.getElementById('etincelles'), x = cv.getContext('2d');
  gsap.set(svg, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
  const defs = el('defs', {}, svg);
  const toutes = LETTRES.map((l) => `<path transform="translate(${l.x} 0)" d="${l.d}"/>`).join('');
  defs.innerHTML = `<mask id="hors" maskUnits="userSpaceOnUse" x="-20" y="-20" width="572" height="141"><rect x="-20" y="-20" width="572" height="141" fill="#fff"/><g fill="#000">${toutes}</g></mask><clipPath id="dans">${toutes}</clipPath>
   <radialGradient id="feu"><stop offset="0" stop-color="#fff"/><stop offset=".16" stop-color="#ffd9b0"/><stop offset=".4" stop-color="#ff7a2a" stop-opacity=".5"/><stop offset="1" stop-color="#ff5a10" stop-opacity="0"/></radialGradient>`;
  // 12 éclats : 6 colonnes × 2 rangées aux coupes irrégulières
  const h = [-18, 78, 168, 262, 356, 452, 550], m = [48, 60, 44, 57, 49, 61, 50], b = [-15, 88, 160, 270, 348, 444, 548], hy = [-13, -16, -12, -15, -17, -11, -14], by = [116, 119, 114, 118, 115, 119, 115];
  const eclats = [];
  for (let i = 0; i < 6; i++) for (let r = 0; r < 2; r++) {
    const mi = (h[i] + b[i]) / 2 + (i % 2 ? 9 : -9) * (i > 0), mj = (h[i + 1] + b[i + 1]) / 2 + ((i + 1) % 2 ? 9 : -9) * (i < 5);
    const pts = r ? [[mi, m[i]], [mj, m[i + 1]], [b[i + 1], by[i + 1]], [b[i], by[i]]] : [[h[i], hy[i]], [h[i + 1], hy[i + 1]], [mj, m[i + 1]], [mi, m[i]]];
    const id = `e${i}${r}`; el('polygon', { points: pts.map((p) => p.join()).join(' ') }, el('clipPath', { id }, defs));
    const g = el('g', {}, svg), g2 = el('g', { 'clip-path': `url(#${id})` }, g);
    el('image', { href: 'img/dalle.webp', x: -20, y: -20, width: 572, height: 141, preserveAspectRatio: 'none', mask: 'url(#hors)' }, g2);
    eclats.push({ g, cx: (pts[0][0] + pts[1][0]) / 2, cy: r ? 88 : 18, r });
  }
  const dedans = el('g', { 'clip-path': 'url(#dans)' }, svg); el('image', { href: 'img/dalle.webp', x: -20, y: -20, width: 572, height: 141, preserveAspectRatio: 'none' }, dedans);
  const pierre = el('image', { href: 'img/logo-pierre.webp', x: -20, y: -20, width: 572, height: 141, opacity: 0, style: 'filter:brightness(.74)' }, svg);
  const traits = el('g', { fill: 'none', stroke: '#ffb98c', 'stroke-width': 1.1, style: 'filter:drop-shadow(0 0 2px #ff7a2a)' }, svg);
  const laser = [];
  for (const l of LETTRES) for (const d of l.d.split(/(?=M)/)) { const p = el('path', { d, transform: `translate(${l.x} 0)`, pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, traits); const t = el('circle', { r: 13, fill: 'url(#feu)', opacity: 0 }, svg); laser.push({ p, t, x: l.x, L: p.getTotalLength(), a: l.x / 532 * .62 + Math.random() * .03 }); }

  let W, H, S; const taille = () => { S = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; cv.width = W * S; cv.height = H * S; }; taille(); addEventListener('resize', taille);
  let gr = [], fini = false, av = performance.now();
  const jet = (px, py, n, v, chaud = true) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = v * (.2 + Math.random()); gr.push({ x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .45, v: 1, d: .7 + Math.random() * 1.4, r: .5 + Math.random() * 1.5, c: chaud }); } };
  (function boucle(t) { if (fini) return; const dt = Math.min(.05, (t - av) / 1000 || 0); av = t; x.setTransform(S, 0, 0, S, 0, 0); x.clearRect(0, 0, W, H);
    gr = gr.filter((p) => (p.v -= dt * p.d) > 0); for (const p of gr) { p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; x.globalAlpha = p.v; x.fillStyle = p.c ? (p.v > .6 ? '#fff0dc' : '#ff8a3c') : '#b9bfc6'; x.fillRect(p.x, p.y, p.r, p.r * (p.c ? 2 : 1)); } requestAnimationFrame(boucle); })(av);
  const ecran = (px, py) => { const r = svg.getBoundingClientRect(); return [r.left + (px + 20) / 572 * r.width, r.top + (py + 20) / 141 * r.height]; };

  clearInterval(window.__compte); const deja = (+num.textContent || 0) / 100, o = { p: 0 };
  const maj = () => { const av = deja + (1 - deja) * o.p; num.textContent = Math.round(av * 100); num.style.transform = `translateX(${av * (W - num.offsetWidth - parseFloat(getComputedStyle(num).left) * 2)}px)`;
    for (const l of laser) { const q = Math.min(1, Math.max(0, (o.p - l.a) / .34)); l.p.setAttribute('stroke-dashoffset', 1 - q); const actif = q > 0 && q < 1; l.t.setAttribute('opacity', actif ? .75 + Math.random() * .25 : 0); if (actif) { const c = l.p.getPointAtLength(q * l.L); l.t.setAttribute('cx', c.x + l.x); l.t.setAttribute('cy', c.y); if (Math.random() < .55) jet(...ecran(c.x + l.x, c.y), 2, 150); } } };
  const sortir = () => { if (fini) return; fini = true; removeEventListener('resize', taille); boite.remove(); fin(); };
  const tl = gsap.timeline({ onComplete: sortir });
  tl.from(svg, { opacity: 0, duration: .5 }).to(o, { p: 1, duration: 2.5, ease: 'power1.inOut', onUpdate: maj }, .2).addPause('+=0', () => { boite.classList.add('attend'); pret.then(() => { boite.classList.remove('attend'); tl.play(); }); })
    .add('casse', '+=.18').add(() => { for (const e of eclats) jet(...ecran(e.cx, e.cy), 10, 330, false); jet(...ecran(266, 50), 60, 420); }, 'casse')
    .to(num, { yPercent: 130, opacity: 0, duration: .5, ease: 'power3.in' }, 'casse');
  eclats.forEach((e, i) => { const d = Math.random() * .14 + (e.r ? 0 : .06), k = (e.cx - 266) / 266;
    tl.fromTo(e.g, { svgOrigin: `${e.cx} ${e.cy}`, rotation: 0, x: 0, y: 0 }, { x: k * 46 + (Math.random() - .5) * 18, rotation: (Math.random() - .5) * 75 + k * 20, duration: 1.15, ease: 'power1.out' }, 'casse+=' + d).to(e.g, { y: 330 + Math.random() * 60, duration: 1.15, ease: 'power2.in' }, '<').to(e.g, { opacity: 0, duration: .35 }, '<.75'); });
  tl.to(svg, { y: 5, duration: .05, repeat: 5, yoyo: true }, 'casse')
    .to(pierre, { opacity: 1, duration: .55 }, 'casse+=.55').to(traits, { opacity: 0, duration: .6 }, 'casse+=.6')
    .to(svg, { width: () => cible().w, left: () => cible().x, top: () => cible().y, duration: 1.25, ease: 'expo.inOut' }, 'casse+=1')
    .to(boite, { backgroundColor: 'rgba(0,0,0,0)', duration: 1, ease: 'power2.inOut' }, 'casse+=1.35');
  boite.querySelector('.intro__skip').addEventListener('click', () => { tl.kill(); sortir(); });
  return tl;
}
