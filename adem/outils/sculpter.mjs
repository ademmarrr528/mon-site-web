/* Sculpte le personnage en code (champ de distance → maillage) : node outils/sculpter.mjs
   Sort modele/adem.bin + .json et modele/adem-leger.bin + .json (téléphones), lus par js/avatar.js. Repère : les yeux sont à y = 0, le visage regarde vers +z. */
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const { abs, sqrt, min, max, sin, cos, PI, exp, atan2, hypot, floor } = Math;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const k0 = sqrt(x * x / a / a + y * y / b / b + z * z / c / c), k1 = sqrt(x * x / a ** 4 + y * y / b ** 4 + z * z / c ** 4); return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
const sph = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
const cap = (x, y, z, A, B, r1, r2 = r1) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], h = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * h, py - by * h, pz - bz * h) - mix(r1, r2, h); };
const hash = (x, y, z) => { const n = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - floor(n); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = ss(0, 1, x - i), g = ss(0, 1, y - j), h = ss(0, 1, z - k), L = (a, b) => mix(hash(i, j + a, k + b), hash(i + 1, j + a, k + b), f); return mix(mix(L(0, 0), L(1, 0), g), mix(L(0, 1), L(1, 1), g), h); };

/* ---------- Tête : formes rondes et douces, façon jouet ---------- */
const OEIL = [.318, 0, .475], RO = .262;
/* ouverture de l'œil (mêmes formules dans js/avatar.js) */
const arc = (X, Y, w, h) => { const r = (w * w + h * h) / (2 * h); return hypot(X, Y - (h - r)) - r; };
const ouverture = (ex, ey) => { const X = .998 * ex + .06 * ey, Y = -.06 * ex + .998 * ey; return [arc(X, Y, .198, .132), arc(X, -Y, .198, .090)]; };
/* bouche : un grand sourire ouvert entre deux courbes */
const YH = (x) => -.560 + .50 * x * x, YB = (x) => -.700 + 1.85 * x * x;
const bouche = (x, y) => max((y - YH(x)) / sqrt(1 + (x) ** 2), (YB(x) - y) / sqrt(1 + (3.7 * x) ** 2));
function crane(x, y, z) {
  const ax = abs(x); let d = ell(x, y - .36, z + .12, .80, .86, .88);
  d = smin(d, ell(x, y + .20, z - .03, .660, .80, .735), .30);
  d = smin(d, sph(ax - .335, y + .40, z - .37, .285), .30);              // joues
  d = smin(d, sph(ax - .30, y + .66, z - .10, .22), .30);                // mâchoire
  d = smin(d, ell(x, y + .945, z - .42, .225, .125, .20), .26);           // menton
  d = smin(d, ell(x, y + .58, z - .52, .34, .23, .255), .22);             // autour de la bouche
  return d;
}
function visage(x, y, z) {
  const ax = abs(x); let d = crane(x, y, z);
  if (z > .1) { const ex = ax - OEIL[0], ey = y - OEIL[1], ez = z - OEIL[2];
    d = smax(d, -ell(ex + .02, ey - .02, ez - .38, .24, .17, .14), .22); d = smin(d, sph(ex, ey, ez, RO + .034), .13);
    d = smin(d, cap(ax, y, z, [.14, .285, .69], [.46, .30, .58], .05), .16);
    const [u, l] = ouverture(ex, ey), o2 = max(u, l), d0 = d; if (ez > 0) { if (ey > 0) d = smax(d, -(hypot((u - .056) * .8, d0) + .06 * (1 - ss(.02, .10, ey)) - .006), .045); d = smax(d, -max(o2, -ez + .03), .026); } }
  let n = cap(x, y, z, [0, .06, .665], [0, -.22, .800], .050, .085); n = smin(n, ell(x, y + .285, z - .860, .125, .108, .118), .09); n = smin(n, ell(ax - .112, y + .318, z - .775, .070, .062, .080), .07);
  d = smin(d, n, .10); d = smax(d, -ell(ax - .058, y + .392, z - .845, .036, .020, .045), .026);
  return d;
}
const lip = (x, y) => { const b = bouche(x, y), bord = max(0, 1 - (x / .355) ** 2) ** .9, bas = y < (YH(x) + YB(x)) / 2 ? 1 : 0; return b < -.03 ? 0 : bord * (bas ? .034 * exp(-(((b - .032) / .036) ** 2)) : .022 * exp(-(((b - .024) / .026) ** 2))); };
function peau(x, y, z) {
  const ax = abs(x); let d = visage(x, y, z);
  if (z > .25 && y < -.2 && y > -1.0) { d -= lip(x, y) * ss(.35, .55, z); 
    d = smax(d, -max(bouche(x, y), -(z - .30)), .030); }
  if (ax > .5 && abs(y + .16) < .5) { const px = ax - .700, pz = z + .02, u = px * .64 - pz * .768, v = px * .768 + pz * .64, w = y + .150 - .08 * u, e2 = hypot((u - .075) / .175, w / (w > 0 ? .235 : .245)), f = (e2 - 1) * .175;
    let o = max(f, abs(v) - .040) - .022; o = smin(o, hypot(f + .014, v - .020) - .044, .03); o = smax(o, -ell(u - .055, w - .005, v - .090, .105, .155, .085), .045); o = smin(o, ell(u - .040, w - .01, v - .012, .050, .095, .030), .05); d = smin(d, o, .06); }
  d = smin(d, cap(x, y, z, [0, -.70, -.16], [0, -2.1, -.22], .345, .40), .14); return d;
}
const oeil = (x, y, z) => sph(abs(x) - OEIL[0], y - OEIL[1], z - OEIL[2], RO);
/* dents : une bande arrondie juste derrière les lèvres, découpée en dents */
const dents = (x, y, z) => { const c = visage(x, y, z) + .085, bas = YH(x) - .088 + .16 * x * x, u = x / .092, i = Math.round(u), g = abs(u - i) * .092; let d = smax(abs(c) - .032, max(y - YH(x) - .05, bas - y - .004 * (1 - (g / .046) ** 2)), .022); d = smax(d, -(hypot(.046 - g, c + .036) - .008), .012); return smax(d, abs(x) - .335, .02); };

const LIGNE = [[0, .62], [.42, .62], [.74, .52], [.98, .30], [1.14, -.02], [1.32, -.10], [1.48, .10], [1.75, .14], [2.0, -.05], [2.4, -.50], [PI, -.66]];
const ligne = (x, z) => { const a = atan2(abs(x), z + .05); for (let i = 1; i < LIGNE.length; i++) if (a <= LIGNE[i][0]) { const [a0, h0] = LIGNE[i - 1], [a1, h1] = LIGNE[i]; return mix(h0, h1, ss(0, 1, (a - a0) / (a1 - a0))); } return -.66; };
/* volume des cheveux : le dessous plein (calotte) et la surface que suivent les mèches */
const volume = (x, y, z) => smin(ell(x, y - .46, z + .13, .865, .83, .95), crane(x, y, z) - .045, .14);
const calotte = (x, y, z) => smax(volume(x, y, z), (ligne(x, z) + .05 - y) * .7, .10);

/* ---------- Hoodie ---------- */
function hoodie(x, y, z) {
  const ax = abs(x); let t = ell(x, y + 3.35, z + .16, 1.16, 1.72, .84);
  t = smin(t, cap(ax, y, z, [.35, -1.98, -.18], [1.02, -2.28, -.18], .36, .40), .34);
  let b = cap(ax, y, z, [1.10, -2.36, -.18], [1.52, -4.3, -.02], .400, .40); b += .020 * sin(y * 6.5 + ax * 5 + z * 2) * ss(-2.5, -3.2, y); t = smin(t, b, .13);
  t += .040 * (noise(x * 1.9 + 3, y * 1.3, z * 1.9) - .5) + .020 * sin((y + ax * .85) * 7.5 + z * 2) * ss(.25, .75, ax) * ss(1.25, .8, ax) * ss(-1.95, -2.3, y);
  // capuche : un gros bourrelet qui monte dans la nuque et descend en V devant
  const cz = z + .16, a = atan2(ax, cz), r = hypot(x, cz), v = exp(-((a / .62) ** 1.5)), dos = ss(1.5, 2.9, a);
  const R1 = .640 + .10 * ss(.4, 1.5, a) - .02 * dos + .04 * v, y1 = -1.27 - .56 * v + .10 * dos, dr = (r - R1), dy = y - y1, inc = .35, u = dr * cos(inc) + dy * sin(inc), w = -dr * sin(inc) + dy * cos(inc);
  let c = ell(u, w, 0, .165 - .045 * v, .335 - .15 * v, 9); c += .018 * sin(a * 7 + dy * 5) * (1 - v) * ss(.3, .9, a);
  const r2 = r - (R1 - .150), dy2 = y - (y1 - .06 + .04 * v); c = smin(c, hypot(r2 * 1.15, dy2 * .62) - (.105 - .02 * v), .035);
  c = smin(c, ell(x, y + 1.56, z + .98, .66, .50, .32), .22);
  t = smin(smin(t, ell(x, y + 1.93, z + .20, .92, .56, .68), .16), c, .09); t = smax(t, -cap(x, y, z, [0, -.8, -.16], [0, -2.0, -.20], .425, .44), .05);
  return smax(t, -4.05 - y, .04);
}
const tout = (x, y, z) => min(peau(x, y, z), calotte(x, y, z), hoodie(x, y, z), oeil(x, y, z));

/* ---------- Champ → maillage (surface nets) ---------- */
const grad = (f, x, y, z, e = .004) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
function mailler(f, lo, hi, h, en = .005) {
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = N, V = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), B = 4;
  // on ne calcule finement que près de la surface
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), loin = abs(c) > h * B * 1.7; for (let c2 = k; c2 < min(nz, k + B); c2++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++) V[id(a, b, c2)] = loin ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h); }
  const map = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], C = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = []; let s = 0; for (let c = 0; c < 8; c++) { const w = V[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(w); if (w < 0) s++; } if (!s || s === 8) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of C) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    map[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
  }
  const quad = (a, b, c, d, r) => { if (min(a, b, c, d) < 0) return; r ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = V[id(i, j, k)] < 0;
    if (v !== V[id(i + 1, j, k)] < 0) quad(map[id(i, j - 1, k - 1)], map[id(i, j, k - 1)], map[id(i, j, k)], map[id(i, j - 1, k)], !v);
    if (v !== V[id(i, j + 1, k)] < 0) quad(map[id(i - 1, j, k - 1)], map[id(i - 1, j, k)], map[id(i, j, k)], map[id(i, j, k - 1)], !v);
    if (v !== V[id(i, j, k + 1)] < 0) quad(map[id(i - 1, j - 1, k)], map[id(i, j - 1, k)], map[id(i, j, k)], map[id(i - 1, j, k)], !v); }
  const NR = []; for (let i = 0; i < P.length; i += 3) { for (let q = 0; q < 2; q++) { const g = grad(f, P[i], P[i + 1], P[i + 2]), d = f(P[i], P[i + 1], P[i + 2]) / max(g[3], .5) * .8; for (let c = 0; c < 3; c++) P[i + c] -= cl(d, -h * .6, h * .6) * g[c]; } const g = grad(f, P[i], P[i + 1], P[i + 2], en); NR.push(g[0], g[1], g[2]); }
  return { P, N: NR, I };
}
const ao = (x, y, z, n) => { let o = 0, w = 1; for (const s of [.03, .08, .16, .32, .55]) { o += max(0, s - tout(x + n[0] * s, y + n[1] * s, z + n[2] * s)) * w / s; w *= .74; } return cl(1 - o * .50); };

/* ---------- Couleurs de la peau (les contours nets sont peints dans le shader) ---------- */
const PEAU = [.700, .385, .255], ROUGE = [.800, .215, .135], POIL = [.030, .017, .013];
function couleur(x, y, z) {
  const ax = abs(x), c = [...PEAU], m = (k, t) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], k[i], cl(t)); };
  m([.76, .45, .31], .6 * ss(.05, .5, y) * ss(.2, .7, z)); m([.76, .45, .31], .5 * exp(-(x * x / .05 + (y + .86) ** 2 / .03)) * ss(.3, .6, z));
  m(ROUGE, .62 * exp(-((ax - .44) ** 2 / .036 + (y + .27) ** 2 / .022)) * ss(.2, .5, z)); m(ROUGE, .58 * exp(-(x * x / .022 + (y + .285) ** 2 / .014)) * ss(.72, .9, z)); m(ROUGE, .62 * ss(.68, .84, ax) * ss(.25, .1, y) * ss(-.55, -.35, y));
  m([.62, .235, .16], .34 * exp(-((ax - OEIL[0]) ** 2 / .055 + (y - .02) ** 2 / .034)) * ss(.4, .6, z)); m([.56, .22, .14], .5 * ss(-1.0, -1.35, y));
  const hl = y - ligne(x, z), oreille = ax > .69 && y < .15 && z < .2 ? 1 : 0; m(POIL, ss(-.02, .09, hl) * (1 - oreille) * .97); return c;
}

/* ---------- Outils mèches ---------- */
let g0 = 20261; const R = () => (g0 = g0 * 16807 % 2147483647) / 2147483647;
const tracer = (f, o, d, T = 3) => { let t = 0; for (let i = 0; i < 110; i++) { const v = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (v < .0006) break; t += v * .8; if (t > T) return null; } return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; };
const nor = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); }, croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* Grosses mèches : des rubans épais qui partent de la raie, suivent le volume et finissent en virgule */
const RAIE = [[.20, 1.3, .06], [.08, 1.3, -.34]];
const flux = (p) => { const [A, B] = RAIE, k = cl(((p[0] - A[0]) * (B[0] - A[0]) + (p[2] - A[2]) * (B[2] - A[2])) / ((B[0] - A[0]) ** 2 + (B[2] - A[2]) ** 2)); return nor([p[0] - mix(A[0], B[0], k), -.35 - .5 * ss(.9, .2, p[1]), p[2] - mix(A[2], B[2], k)]); };
const tangent = (d, n) => { const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; return nor(d.map((v, i) => v - n[i] * k)); };
const poser = (p, h) => { for (let i = 0; i < 3; i++) { const g = grad(volume, ...p, .01), v = volume(...p) - h; p = p.map((c, k) => c - g[k] * v * .95); } return p; };
function coiffure() {
  const SEG = 34, L = [], lisser = (P, n) => { for (let q = 0; q < n; q++) P = P.map((p, i) => (i && i < P.length - 1 ? p.map((v, k) => v * .5 + (P[i - 1][k] + P[i + 1][k]) * .25) : p)); return P; };
  const ligneDe = (phi) => { const [A, B] = RAIE, k = .5 - .5 * cos(phi), o = [mix(A[0], B[0], k) + sin(phi) * .10, 1.35, mix(A[2], B[2], k) + cos(phi) * .10]; let p = poser(tracer(volume, [o[0], 2.4, o[2]], [0, -1, 0]) || o, 0), s = 0; const pts = [p]; while (s < 2.4) { const n = grad(volume, ...p, .01).slice(0, 3), d = tangent(flux(p), n); p = poser(p.map((v, i) => v + d[i] * .02), 0); s += .02; pts.push(p); if (p[1] < ligne(p[0], p[2])) break; } return pts; };
  // [nombre, fin sur la ligne (1 = lisière), longueur, largeur, hauteur au-dessus du volume]
  const RANGS = [[44, 1.10, .66, .098, .030], [40, .92, .74, .112, .060], [34, .74, .76, .120, .090], [28, .56, .74, .124, .115], [20, .40, .62, .122, .140], [11, .26, .46, .115, .160], [36, .98, .62, .125, .022], [36, .78, .66, .135, .030], [30, .58, .62, .135, .040], [22, .40, .52, .130, .050]];
  RANGS.forEach(([N, fin, lon, lar, ht], r) => { for (let i = 0; i < N; i++) {
    const u0 = (i + .5 * (r % 2) + (r > 5 ? .25 : 0) + (R() - .5) * .55) / N * 6.283, phi = u0 + .20 * sin(2 * u0), fl = ligneDe(phi), tot = fl.length * .02, av = max(0, cos(phi)), q0 = fl[fl.length - 1], cote = ss(.55, .75, abs(q0[0])) * ss(-.55, -.2, q0[2]) * ss(.75, .45, q0[2]);
    const fin2 = r === 0 ? tot * 1.0 + mix(.10, .20, R()) * (1 - cote * .8) + av * .03 : tot * (fin + (R() - .5) * .10), len = min(lon * mix(.85, 1.15, R()), fin2 + .05), deb = max(0, fin2 - len);
    let p = poser(fl[min(fl.length - 1, floor(deb / .02))], -.02), sens = R() < .5 ? -1 : 1; if (r === 0 && av > .5) sens = q0[0] > .2 ? 1 : -1; const A = mix(.35, .75, R()), ph = R() * 6.283, freq = mix(.7, 1.1, R()), crochet = mix(2.0, 4.2, R()) * (r === 0 && cote > .5 ? .5 : 1), leve = R() < .5 ? mix(.08, .22, R()) : mix(0, .05, R()), pts = [];
    for (let s = 0; s <= SEG; s++) { const t = s / SEG, n = grad(volume, ...p, .01).slice(0, 3), d = tangent(flux(p), n), w = croix(n, d), al = A * sin(freq * t * 6.283 + ph) * (1 - t * .5) + sens * crochet * max(0, (t - .48) / .52) ** 1.7, dir = d.map((v, k) => v * cos(al) + w[k] * sin(al)), h = -.03 + (ht + .035) * ss(0, .30, t) + .03 * sin(PI * t) + leve * ss(.62, 1, t) ** 1.5;
      let P = poser(p, h); const dd = peau(...P); if (dd < .062) { const g = grad(peau, ...P, .01); P = P.map((v, k) => v + g[k] * (.062 - dd)); } pts.push([...P, ...n]); p = p.map((v, k) => v + dir[k] * len / SEG * (1 + .25 * t)); }
    if (pts.some((q) => q[2] > .35 && q[1] < .36 && abs(q[0]) < .62)) { const c = pts.map((q) => q[1]), m = min(...c), k = max(0, mix(.36, .50, R()) - m); pts.forEach((q, j) => { q[1] += k * (j / SEG); }); }
    if (r > 0 && r < 3 && av > .55 && R() < .35) continue;
    L.push({ pts: lisser(pts, 2), e: lar * mix(.72, 1.22, R()) }); } });
  // la frange : des mèches choisies une à une [x de départ, x d'arrivée, y d'arrivée, largeur, crochet, hauteur]
  for (const [x0, x1, y1, lar, cro, ht] of [[.02, -.50, .50, .118, -3.2, .10], [.10, -.30, .47, .128, -3.5, .15], [-.10, -.66, .32, .110, -2.4, .08], [.14, -.10, .46, .120, -3.9, .19], [.20, .04, .45, .098, 3.3, .17], [.24, .26, .46, .124, 3.1, .13], [.26, .44, .42, .115, 2.8, .15], [.28, .62, .30, .108, 2.4, .10], [.04, -.42, .66, .115, -3.0, .20], [.12, -.18, .70, .110, 3.0, .24], [.22, .40, .66, .118, 3.2, .21]]) {
    const a = [x0, 1.12, .28], b = [x1, y1 + .16, .78 - .5 * x1 * x1], pts = []; let p = poser(a, 0), dir = null; const N1 = 17;
    for (let s = 0; s <= SEG; s++) { const t = s / SEG, n = grad(volume, ...p, .01).slice(0, 3), h = -.04 + (ht + .04) * ss(0, .28, t) + .05 * sin(PI * t) + .05 * ss(.7, 1, t); let P = poser(p, h); const dd = peau(...P); if (dd < .068) { const g = grad(peau, ...P, .01); P = P.map((v, k) => v + g[k] * (.068 - dd)); } pts.push([...P, ...n]);
      const but = s < N1 ? tangent(b.map((v, k) => v - p[k] + (k === 0 ? .16 * sin(t * 7 + x1 * 5) : 0)), n) : dir, w = croix(n, but), al = s < N1 ? 0 : cro / (SEG - N1) * (1.35 - .5 * (s - N1) / (SEG - N1)); dir = tangent(but.map((v, k) => v * cos(al) + w[k] * sin(al)), n); const pas = s < N1 ? hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]) / (N1 - s) * 1.03 : .0355 * (1 - .35 * (t - .5)); p = p.map((v, k) => v + dir[k] * pas); }
    L.push({ pts: lisser(pts, 5), e: lar }); }
  // on repère les trous restants et on y pose une mèche
  let bouches = 0; for (let i = 0; i < 1400; i++) { const yy = 1 - 1.75 * (i + .5) / 1400, r = sqrt(max(0, 1 - yy * yy)), a = i * 2.39996, d = [cos(a) * r, yy, sin(a) * r], p = tracer(volume, [d[0] * 2.6, .45 + d[1] * 2.6, -.13 + d[2] * 2.6], d.map((v) => -v)); if (!p || p[1] < ligne(p[0], p[2]) + .08) continue;
    let m = 9; for (const l of L) for (let s = 0; s <= SEG; s += 2) { const q = l.pts[s]; m = min(m, (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2 + (s > SEG * .8 ? .02 : 0)); } if (m < .0125) continue; bouches++;
    let c = p, sens = R() < .5 ? -1 : 1; for (let k = 0; k < 8; k++) { const n = grad(volume, ...c, .01).slice(0, 3); c = poser(c.map((v, j) => v - tangent(flux(c), n)[j] * .025), 0); } const pts = [], len = .52;
    for (let s = 0; s <= SEG; s++) { const t = s / SEG, n = grad(volume, ...c, .01).slice(0, 3), dd = tangent(flux(c), n), w = croix(n, dd), al = .4 * sin(t * 5 + i) * (1 - t) + sens * 2.8 * max(0, (t - .5) / .5) ** 1.7; let P = poser(c, -.03 + .075 * ss(0, .3, t) + .06 * ss(.7, 1, t)); const e = peau(...P); if (e < .062) { const g = grad(peau, ...P, .01); P = P.map((v, k) => v + g[k] * (.062 - e)); } pts.push([...P, ...n]); c = c.map((v, k) => v + (dd[k] * cos(al) + w[k] * sin(al)) * len / SEG); }
    L.push({ pts: lisser(pts, 2), e: .118 }); } console.log('mèches ajoutées', bouches);
  // ombre douce : les mèches du dessous sont assombries par celles qui les couvrent
  const T = L.flatMap((m, i) => m.pts.filter((_, s) => s % 2 === 0).map((q) => [q, i])), f = new Int16Array(L.length * (SEG + 1) * 3), nn = new Int8Array(L.length * (SEG + 1) * 4); let k = 0;
  L.forEach((m, i) => m.pts.forEach((q) => { let o = 0; for (const [e, j] of T) { if (j === i) continue; const x = e[0] - q[0], y = e[1] - q[1], z = e[2] - q[2], h = x * q[3] + y * q[4] + z * q[5]; if (h < .02 || h > .35) continue; const l2 = x * x + y * y + z * z - h * h; if (l2 < .030) o += (1 - l2 / .030) * (1 - h / .4); } for (let c = 0; c < 3; c++) { f[k * 3 + c] = Math.round(q[c] * 12000); nn[k * 4 + c] = Math.round(q[c + 3] * 127); } nn[k * 4 + 3] = Math.round(exp(-o * .42) * 127); k++; }));
  return { n: L.length, seg: SEG, e: L.map((m) => +m.e.toFixed(4)), tab: { p: f, nr: nn } };
}

/* finesse du maillage du hoodie et du crâne : 1 pour les ordinateurs, plus large pour la version légère des téléphones.
   Le visage reste identique partout : plus large, le contour des yeux et de la bouche devient dentelé. */
const FIN = workerData?.fin || 1;
const TACHES = {
  peau: () => piece(mailler((x, y, z) => max(peau(x, y, z), -1.98 - y), [-1.05, -2.04, -1.15], [1.05, 1.32, 1.1], .0205, .008), (p, n) => { const c = couleur(...p); return [sqrt(c[0]), sqrt(c[1]), sqrt(c[2]), ao(...p, n)]; }),
  calotte: () => piece(mailler(calotte, [-1.0, -.9, -1.25], [1.0, 1.45, 1.0], .046 * FIN), (p, n) => [1, 1, 1, ao(...p, n)]),
  hoodie: () => piece(mailler(hoodie, [-2.1, -4.15, -1.6], [2.1, -.7, 1.1], .038 * FIN, .014), (p, n) => [1, 1, 1, ao(...p, n)]),
  dents: () => piece(mailler(dents, [-.40, -.72, .20], [.40, -.42, .90], .0085, .004), (p) => [1, 1, 1, ss(.36, .12, abs(p[0]))]),
  /* sourcils épais, francs vers le nez et effilés dehors */
  sourcils: () => { const F = [-1, 1].map((s) => { const K = [[.128, .262, .046], [.21, .288, .058], [.32, .296, .059], [.43, .272, .050], [.53, .212, .034], [.60, .148, .012]], n = K.length - 1, o = []; for (let i = 0; i <= 40; i++) { const u = i / 40 * n, k = min(n - 1, floor(u)), t = u - k, q = [max(0, k - 1), k, k + 1, min(n, k + 2)].map((j) => K[j]), cr = (c) => .5 * (2 * q[1][c] + (q[2][c] - q[0][c]) * t + (2 * q[0][c] - 5 * q[1][c] + 4 * q[2][c] - q[3][c]) * t * t + (3 * q[1][c] - q[0][c] - 3 * q[2][c] + q[3][c]) * t ** 3), x = s * cr(0), y = cr(1); o.push([tracer(peau, [x, y, 2], [0, 0, -1]) || [x, y, .7], max(.006, cr(2))]); } return o; });
    const f = (x, y, z) => { let d = 9; const P = F[x < 0 ? 0 : 1]; for (let i = 1; i < P.length; i++) d = min(d, cap(x, y, z, P[i - 1][0], P[i][0], P[i - 1][1], P[i][1])); return smax(d, peau(x, y, z) - .030, .030); };
    return piece(mailler(f, [-.68, .10, .35], [.68, .42, 1.0], .0115, .010), () => [1, 1, 1, 1]); },
  /* cordons de la capuche */
  cordons: () => { const F = [-1, 1].map((s) => { const o = []; for (let i = 0; i <= 26; i++) { const t = i / 26, y = -1.88 - t * (s < 0 ? .98 : .90), x = s * (.245 + .030 * sin(t * 2.6)) + .012 * sin(t * 7), q = tracer(hoodie, [x, y, 2], [0, 0, -1], 4); o.push([q[0], q[1], q[2] + (i ? .026 : -.02)]); } return o; });
    const f = (x, y, z) => { let d = 9; const P = F[x < 0 ? 0 : 1]; for (let i = 1; i < P.length; i++) d = min(d, cap(x, y, z, P[i - 1], P[i], .031)); return d; }; const p = piece(mailler(f, [-.42, -2.95, .2], [.42, -1.75, 1.0], .0125 * (1 + (FIN - 1) * .7), .008), () => [1, 1, 1, 1]); return { ...p, bouts: F.map((q) => q[q.length - 1].map((v) => +v.toFixed(3))) }; },
  boucles: coiffure,
  /* autocollants cousus sur la hoodie : [nom, x, y, largeur, hauteur, rotation] */
  stickers: () => { const S = [], P = [], N = [], UV = [], I = [], G = 14;
    const POSE = [['macaron', .68, -2.60, .42, .42, .10], ['mmi', -.68, -2.54, .48, .23, -.08], ['bac', -.80, -2.98, .34, .37, .14], ['paris', .82, -3.08, .28, .38, -.10], ['ballon', -.44, -3.24, .26, .26, 0], ['damier', .43, -3.30, .30, .23, .12], ['manette', -1.40, -3.02, .30, .22, -.16], ['vinyle', 1.40, -3.04, .26, .26, 0], ['coccinelle', -1.14, -2.60, .18, .20, .4], ['fleches', 1.14, -2.66, .20, .18, .1], ['coeur', -.44, -2.82, .16, .16, -.2], ['curseur', .42, -2.94, .15, .17, .1]];
    for (const [nom, x, y, w, h, rot] of POSE) { const c = tracer(hoodie, [x, y, 2], [0, 0, -1], 4); if (!c) { console.log('raté', nom); continue; } let n = [0, 0, 0]; for (let i = 0; i < 40; i++) { const g2 = grad(hoodie, c[0] + (R() - .5) * w, c[1] + (R() - .5) * h, c[2]); n = n.map((v, k) => v + g2[k]); } n = nor([n[0], n[1] * .5, n[2]]);
      let tx = nor(croix([0, 1, 0], n)), ty = croix(n, tx); const cr = cos(rot), sr = sin(rot);[tx, ty] = [tx.map((v, k) => v * cr + ty[k] * sr), ty.map((v, k) => v * cr - tx[k] * sr)];
      const b = P.length / 3; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const u = i / G, v = j / G, q = [0, 1, 2].map((k) => c[k] + tx[k] * (u - .5) * w + ty[k] * (v - .5) * h + n[k] * .4), t = tracer(hoodie, q, n.map((e) => -e), 1.2) || q, m = grad(hoodie, ...t, .05); P.push(...t.map((e, k) => e + m[k] * .014)); N.push(...m.slice(0, 3)); UV.push(u, v); }
      const i0 = I.length; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = b + j * (G + 1) + i; I.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
      S.push({ nom, c: c.map((v) => +v.toFixed(3)), n: n.map((v) => +v.toFixed(3)), i0, ni: I.length - i0, v0: b, nv: (G + 1) ** 2, w, h }); }
    return { liste: S, tab: { p: new Float32Array(P), nr: new Float32Array(N), uv: new Float32Array(UV), i: new Uint16Array(I) }, n: P.length / 3, ni: I.length }; },
};
function piece({ P, N, I }, extra) {
  const n = P.length / 3, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = min(lo[i % 3], P[i]); hi[i % 3] = max(hi[i % 3], P[i]); }
  const q = new Uint16Array(n * 4), nn = new Int8Array(n * 4), c = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { q[i * 4 + k] = Math.round((P[i * 3 + k] - lo[k]) / (hi[k] - lo[k]) * 65535); nn[i * 4 + k] = Math.round(N[i * 3 + k] * 127); } const e = extra([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]); for (let k = 0; k < 4; k++) c[i * 4 + k] = Math.round(cl(e[k]) * 255); }
  return { n, lo, hi, ni: I.length, u32: n >= 65536, tab: { p: q, nr: nn, c, i: n < 65536 ? new Uint16Array(I) : new Uint32Array(I) } };
}

/* chaque colonne de nombres devient une suite d'écarts, octets forts et faibles séparés : le fichier compressé est deux fois
   plus petit, sans rien perdre. C'est demeler(), dans js/avatar.js, qui remet tout en place. */
function ranger(t, nc) {
  const sz = t.BYTES_PER_ELEMENT, n = t.length / nc, o = Buffer.alloc(t.byteLength), M = 2 ** (8 * sz); let k = 0;
  for (let j = 0; j < nc; j++) { const d = new Float64Array(n); let a = 0; for (let i = 0; i < n; i++) { const v = t[i * nc + j]; d[i] = (((v - a) % M) + M) % M; a = v; } for (let b = 0; b < sz; b++) for (let i = 0; i < n; i++) o[k++] = Math.floor(d[i] / 256 ** b) & 255; }
  return o;
}
if (!isMainThread) parentPort.postMessage(TACHES[workerData.nom]());
else for (const [fichier, fin] of [['adem', 1], ['adem-leger', 1.55]]) {
  const t0 = Date.now(), noms = Object.keys(TACHES), res = await Promise.all(noms.map((n) => new Promise((ok, ko) => { const w = new Worker(new URL(import.meta.url), { workerData: { nom: n, fin } }); w.on('message', ok); w.on('error', ko); })));
  const parts = [], man = { oeil: OEIL, ro: RO, pieces: {} }; let off = 0;
  noms.forEach((nom, i) => { const { tab, ...d } = res[i]; for (const k in tab) { const b = nom === 'stickers' ? Buffer.from(tab[k].buffer, tab[k].byteOffset, tab[k].byteLength) : ranger(tab[k], k === 'i' ? 1 : nom === 'boucles' && k === 'p' ? 3 : 4), p = (4 - b.length % 4) % 4; d[k] = off; if (nom !== 'stickers') (d.range ||= []).push([off, tab[k].length, k === 'i' ? 1 : nom === 'boucles' && k === 'p' ? 3 : 4, tab[k].BYTES_PER_ELEMENT]); parts.push(b, Buffer.alloc(p)); off += b.length + p; } man.pieces[nom] = d; console.log(nom, d.n, d.ni ? d.ni / 3 + ' faces' : ''); });
  writeFileSync(new URL(`../modele/${fichier}.bin`, import.meta.url), gzipSync(Buffer.concat(parts), { level: 9 })); writeFileSync(new URL(`../modele/${fichier}.json`, import.meta.url), JSON.stringify(man)); console.log(fichier, (off / 1024 | 0) + ' Ko', Date.now() - t0, 'ms');
}
