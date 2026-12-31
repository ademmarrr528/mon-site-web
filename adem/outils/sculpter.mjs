/* Sculpte le personnage en code (champ de distance → maillage) : node outils/sculpter.mjs
   Sort modele/adem.bin + modele/adem.json, lus par js/avatar.js. Repère : les yeux sont à y = 0, le visage regarde vers +z. */
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const { abs, sqrt, min, max, sin, cos, PI, exp, atan2, hypot, floor } = Math;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const k0 = sqrt(x * x / a / a + y * y / b / b + z * z / c / c), k1 = sqrt(x * x / a ** 4 + y * y / b ** 4 + z * z / c ** 4); return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
const sph = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
const cap = (x, y, z, A, B, r1, r2 = r1) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], h = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * h, py - by * h, pz - bz * h) - mix(r1, r2, h); };
const hash = (x, y, z) => { const n = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - floor(n); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = ss(0, 1, x - i), g = ss(0, 1, y - j), h = ss(0, 1, z - k), L = (a, b) => mix(hash(i, j + a, k + b), hash(i + 1, j + a, k + b), f); return mix(mix(L(0, 0), L(1, 0), g), mix(L(0, 1), L(1, 1), g), h); };

/* ---------- Tête ---------- */
const OEIL = [.335, 0, .665], RO = .198;
function crane(x, y, z) {
  const ax = abs(x);
  let d = ell(x, y - .40, z + .14, .80, .90, .95);
  d = smin(d, ell(x, y + .28, z - .04, .725, 1.0, .80), .25);
  d = smin(d, sph(ax - .33, y + .84, z - .16, .325), .30);                    // mâchoire
  d = smin(d, ell(x, y + 1.17, z - .42, .36, .27, .36), .26);                 // menton
  d = smin(d, sph(ax - .40, y + .36, z - .56, .235), .28);                    // pommettes
  d = smin(d, cap(ax, y, z, [.12, .30, .77], [.50, .27, .58], .10), .20);     // arcades
  return d;
}
/* bouche : repère local penché (la grimace), courbé vers le bas aux coins */
const TH = .15, CB = cos(TH), SB = sin(TH);
const bouche = (x, y) => { const dx = x - .01, dy = y + .885, X = CB * dx + SB * dy, Y = -SB * dx + CB * dy; return [X, Y + .78 * X * X, (() => { const r = .085, hh = .096 + .055 * X, qx = abs(X) - (.355 - r), qy = abs(Y + .78 * X * X) - (hh - r); return (hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r) * .85; })()]; };
function peau(x, y, z) {
  const ax = abs(x); let d = crane(x, y, z);
  // nez rond
  let n = cap(x, y, z, [0, .04, .80], [0, -.40, 1.08], .062, .115); n = smin(n, ell(x, y + .445, z - 1.115, .160, .132, .140), .10); n = smin(n, ell(ax - .138, y + .475, z - 1.0, .082, .078, .105), .06);
  d = smin(d, n, .11); d = smax(d, -ell(ax - .070, y + .565, z - 1.06, .044, .034, .058), .035);
  // yeux ronds : la paupière est une coque autour du globe, percée d'une ouverture en amande
  if (z > .2) { const ex = ax - OEIL[0], ey = y - OEIL[1], ez = z - OEIL[2]; d = smax(d, -ell(ex, ey - .02, ez - .30, .235, .20, .16), .14); d = smin(d, sph(ex, ey, ez, RO + .042), .075);
    const oy = ey + .012 + .10 * ex, b = oy > 0 ? .150 : .118, k = hypot(ex / .186, oy / b), o2 = (k - 1) * min(.186, b); d = smax(d, -max(o2, -ez + .02), .036); }
  // bouche ouverte, lèvres qui suivent le visage
  if (z > .3 && y < -.45 && y > -1.4) { const d0 = d, [X, Y, s2] = bouche(x, y), coin = ss(.40, .22, abs(X)), r = (Y > 0 ? .036 + .010 * coin : .040 + .026 * coin); d = smin(d, hypot(s2 - .020, d0 - .004) - r, .05); d = smax(d, -max(s2 + .010, -(d0 + .30)), .030);
    d = smax(d, -cap(ax, y, z, [.20, -.50, .98], [.50, -.80, .72], .022), .09);  // sillons du nez aux coins
    d = smax(d, -ell(x, y + 1.10, z - .90, .20, .035, .08), .10); }
  // grandes oreilles décollées
  if (ax > .5 && abs(y + .30) < .6) { const px = ax - .80, pz = z + .03, c = .80, s = .60, ex = px * s - pz * c * -1 * 0 + 0, en = px * c * 0; const u = px * .72 - pz * .69, v = px * .69 + pz * .72, w = y + .32 - .10 * u; // u : du crâne vers le bord, v : épaisseur
    const e2 = hypot((u - .10) / .205, w / (w > 0 ? .325 : .345)), f = (e2 - 1) * .20; let o = max(f, abs(v) - .035) - .012; o = smin(o, hypot(f + .014, v - .026) - .050, .03);
    o = smax(o, -ell(u - .075, w + .01, v - .090, .125, .225, .108), .035); o = smin(o, hypot((hypot((u - .06) / .115, (w - .03) / .20) - 1) * .12, v - .012) - .020 - (u < .02 ? 9 : 0) * 0, .05); o = smin(o, sph(u + .045, w + .06, v - .055, .042), .05); o = smin(o, ell(u - .02, w + .31, v - .01, .085, .075, .045), .06);
    d = smin(d, o, .06); }
  // long cou
  d = smin(d, cap(x, y, z, [0, -.95, -.14], [0, -2.7, -.26], .345, .40), .14); d = smin(d, cap(ax, y, z, [.36, -1.05, -.10], [.07, -2.12, .10], .05, .05), .10); d = smin(d, sph(x, y + 1.72, z - .13, .05), .14);
  return d;
}
const oeil = (x, y, z) => sph(abs(x) - OEIL[0], y - OEIL[1], z - OEIL[2], RO);
/* dents serrées, moulées sur la courbe du visage */
function dents(x, y, z) { const c = crane(x, y, z) + .105, [X, Y, s2] = bouche(x, y); let d = 9; for (const [y0, h, l, dec] of [[.062, .072, .098, 0], [-.076, .060, .082, .5]]) { const i = floor(X / l + dec), xc = X - (i + .5 - dec) * l, r = .017, q = [abs(xc) - l / 2 + .0015 + r, abs(Y - y0) - h + r, abs(c) - .05 + r]; d = min(d, hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(q[0], q[1], q[2]), 0) - r); } return max(d, s2 - .06) * .8; }

/* ligne d'implantation, selon l'angle autour de la tête (0 = devant) */
const LIGNE = [[0, .72], [.45, .70], [.80, .50], [1.02, .22], [1.20, -.12], [1.40, .02], [1.70, .10], [2.0, -.20], [2.35, -.46], [PI, -.60]];
const ligne = (x, z) => { const a = atan2(abs(x), z + .05); for (let i = 1; i < LIGNE.length; i++) if (a <= LIGNE[i][0]) { const [a0, h0] = LIGNE[i - 1], [a1, h1] = LIGNE[i]; return mix(h0, h1, ss(0, 1, (a - a0) / (a1 - a0))); } return -.6; };
const calotte = (x, y, z) => { const d = smin(ell(x, y - .43, z + .16, .885, .96, 1.03), crane(x, y, z) - .075, .1), t = ligne(x, z) + .03; return smax(d, (t - y) * .7, .12) + .05 * (noise(x * 5, y * 5, z * 5) - .5); };

/* ---------- T-shirt ---------- */
function tee(x, y, z) {
  const ax = abs(x); let t = ell(x, y + 3.95, z + .24, 1.36, 1.72, .86);
  t = smin(t, cap(ax, y, z, [.30, -2.34, -.26], [1.36, -2.74, -.28], .30, .38), .30); t = smin(t, cap(x, y, z, [0, -2.24, -.20], [0, -2.75, -.24], .485, .66), .14); t = smin(t, cap(ax, y, z, [1.40, -2.86, -.26], [1.70, -4.6, -.14], .40, .42), .16);
  // plis : ondulations obliques qui partent des épaules
  const pl = sin((ax * 1.1 + y * 1.7 + .5 * noise(x * 1.7, y * 1.4, z * 1.7) * 3) * 5.2) * .5 + .5; t += .055 * pl * pl * ss(-2.5, -3.2, y) * (.3 + noise(x * 1.3 + 4, y * 1.1, 2)); t += .012 * (noise(x * 3, y * 3, z * 3) - .5);
  t = smax(t, -cap(x, y, z, [0, -1.5, -.15], [0, -2.40, -.20], .43, .435), .05);
  const yc = -2.10 - .17 * ss(-.7, .5, z) , R = hypot(x, (z + .20) * 1.02); t = smin(t, hypot((R - .468) * .9, (y - yc) * .60) - .044, .035);   // col côtelé
  return smax(t, -4.5 - y, .03);
}
const tout = (x, y, z) => min(peau(x, y, z), calotte(x, y, z), tee(x, y, z), oeil(x, y, z));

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

/* ---------- Couleurs de la peau ---------- */
const PEAU = [.560, .322, .212], ROUGE = [.60, .180, .125], LEVRE = [.50, .175, .135], POIL = [.030, .022, .020];
function couleur(x, y, z) {
  const ax = abs(x), c = [...PEAU], m = (k, t) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], k[i], cl(t)); };
  m([.62, .385, .260], .6 * ss(.2, .7, y) * ss(.2, .7, z)); m([.57, .335, .215], .5 * ss(-1.0, -1.3, y) * ss(.2, .6, z));
  m(ROUGE, .62 * exp(-((ax - .45) ** 2 / .040 + (y + .40) ** 2 / .032)) * ss(.2, .5, z)); m(ROUGE, .72 * exp(-(x * x + (y + .45) ** 2) / .030) * ss(.93, 1.10, z)); m(ROUGE, .62 * ss(.78, .98, ax) * ss(.15, -.05, y) * ss(-.8, -.6, y));
  m([.40, .150, .105], .55 * exp(-((ax - OEIL[0]) ** 2 / .045 + (y + .01) ** 2 / .032)) * ss(.5, .7, z)); m(ROUGE, .18 * ss(-1.3, -2.1, y));
  if (z > .4 && y < -.5 && y > -1.35) { const [, , s2] = bouche(x, y), d0 = crane(x, y, z); m(LEVRE, .92 * ss(.066, .040, s2)); m([.10, .018, .016], ss(-.035, -.095, d0) * ss(.012, -.01, s2)); }
  const oreille = ax > .74 && y < .06 ? 1 : 0, hl = y - ligne(x, z); m(POIL, ss(-.02, .10, hl) * (1 - oreille));
  m([.13, .06, .045], .75 * ss(.020, .011, hypot(x + .50, y + .52)) * ss(.3, .5, z)); return c;
}

/* ---------- Outils mèches ---------- */
let g0 = 20261; const R = () => (g0 = g0 * 16807 % 2147483647) / 2147483647;
const tracer = (f, o, d, T = 3) => { let t = 0; for (let i = 0; i < 110; i++) { const v = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (v < .0006) break; t += v * .8; if (t > T) return null; } return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; };
const nor = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); }, croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const TACHES = {
  peau: () => piece(mailler((x, y, z) => max(peau(x, y, z), -2.62 - y), [-1.25, -2.68, -1.2], [1.25, 1.4, 1.35], .0200, .010), (p, n) => { const c = couleur(...p); return [sqrt(c[0]), sqrt(c[1]), sqrt(c[2]), ao(...p, n)]; }),
  dents: () => piece(mailler(dents, [-.5, -1.25, .5], [.5, -.6, 1.2], .0110), (p) => { const [, , s2] = bouche(p[0], p[1]); return [1, 1, 1, ss(.045, -.055, s2) * .85 + .12]; }),
  calotte: () => piece(mailler(calotte, [-1.1, -1.0, -1.35], [1.1, 1.55, 1.1], .040), (p, n) => [1, 1, 1, ao(...p, n)]),
  tee: () => piece(mailler(tee, [-2.35, -4.6, -1.2], [2.35, -1.85, .8], .034, .008), (p, n) => [1, 1, 1, ao(...p, n)]),
  sourcils: () => { // une forme épaisse par sourcil, posée sur l'arcade
    const L = []; for (const s of [-1, 1]) { const pts = [[.130, .335, .040], [.20, .372, .062], [.30, .402, .066], [.41, .398, .060], [.51, .352, .046], [.595, .285, .018]].map(([x, y, r]) => { const p = tracer(peau, [s * x, y + (s > 0 ? .012 : 0), 2], [0, 0, -1]) || [s * x, y, .8]; return [p, r]; }); L.push(pts); }
    const f = (x, y, z) => { let d = 9; const pts = L[x < 0 ? 0 : 1]; for (let i = 1; i < pts.length; i++) d = smin(d, cap(x, y, z, pts[i - 1][0], pts[i][0], pts[i - 1][1], pts[i][1]), .02); const p = peau(x, y, z); const st = sin((abs(x) * 1.0 - y * 1.25) * 92 + noise(x * 14, y * 14, 1) * 4); return smax(d, p - .042, .03) + .0028 * st; };
    return piece(mailler(f, [-.72, .2, .4], [.72, .52, 1.1], .0125), (p) => [1, 1, 1, 1]); },
  boucles: () => { const SEG = 26, B = [], E = [], NB = 620;
    for (let i = 0; i < NB; i++) {
      const yy = 1 - 2 * (i + .5) / NB, a = i * 2.39996 + R() * .3, r = sqrt(1 - yy * yy), dir = [cos(a) * r, yy, sin(a) * r], p = tracer(calotte, [dir[0] * 2.6, .3 + dir[1] * 2.6, -.12 + dir[2] * 2.6], dir.map((v) => -v)); if (!p) continue;
      const hl = p[1] - ligne(p[0], p[2]); if (hl < -.02) continue; if (abs(p[0]) > .72 && p[1] < .16 && p[2] > -.45 && p[2] < .30) continue;
      const n = grad(crane, ...p), haut = ss(.30, .95, p[1]), avant = ss(.25, .80, p[2]) * ss(.45, .8, p[1]), L = mix(.24, .46, haut) * (.8 + R() * .45) + avant * .16, rad = mix(.055, .098, haut) * (.8 + R() * .45), tours = mix(1.25, 1.75, R()), sens = R() < .5 ? -1 : 1, ph = R() * 6.283, tomb = mix(.020, .040, R());
      let d = nor([n[0] + (R() - .5) * .7, n[1] * .8 + (R() - .5) * .6, n[2] + (R() - .5) * .7 + avant * .35]), c = p.map((v, k) => v - n[k] * .06); const pts = [];
      for (let s = 0; s <= SEG; s++) { const t = s / SEG, w = nor(abs(d[1]) < .9 ? croix(d, [0, 1, 0]) : croix(d, [1, 0, 0])), u = croix(d, w), th = ph + sens * t * tours * 6.283, q = rad * ss(0, .22, t) * (1 - .35 * t); let P = [0, 1, 2].map((k) => c[k] + (w[k] * cos(th) + u[k] * sin(th)) * q); const dd = peau(...P); if (dd < .05 && t > .1) { const gg = grad(peau, ...P); P = P.map((v, k) => v + gg[k] * (.05 - dd)); } pts.push(...P);
        c = c.map((v, k) => v + d[k] * L / SEG); d = nor([d[0], d[1] - tomb - .030 * avant, d[2] + avant * .020]); }
      B.push(pts); E.push(mix(.046, .060, haut) * (.85 + R() * .35));
    } return mech(B, E, SEG); },
  stickers: () => { const S = [], P = [], N = [], UV = [], I = [], G = 14;
    /* [nom, départ du rayon, largeur, hauteur, rotation] */
    const POSE = [['bac', [-.56, -.24, 2], .27, .27, .14], ['mmi', [0, -.17, 2.5], .30, .145, -.06], ['paris', [.56, -.30, 2], .22, .30, -.16], ['ballon', [-.41, -.555, 2], .17, .17, .1], ['manette', [-.60, -.62, 1.6], .24, .18, -.25], ['vinyle', [.52, -.60, 2], .18, .18, 0], ['coccinelle', [.60, .20, 1.8], .15, .15, .5], ['fleches', [-.60, .18, 1.8], .15, .15, .1], ['damier', [.52, -.90, 1.6], .20, .155, .22], ['macaron', [-.12, .575, 2.5], .20, .20, .12], ['coeur', [-.50, -.93, 1.5], .13, .13, -.3], ['curseur', [.62, -.05, 1.8], .12, .12, .1]];
    for (const [nom, o, w, h, rot] of POSE) { const biais = abs(o[0]) > .5, d0 = biais ? nor([-o[0] * .9, 0, -1]) : [0, 0, -1], c = tracer(peau, biais ? [o[0] - d0[0] * 1.4, o[1], .55 - d0[2] * 1.4] : [o[0], o[1], 2.5], d0, 5); if (!c) { console.log('raté', nom); continue; }
      let n = [0, 0, 0]; for (let i = 0; i < 30; i++) { const g2 = grad(peau, c[0] + (R() - .5) * w * .8, c[1] + (R() - .5) * h * .8, c[2]); n = n.map((v, k) => v + g2[k]); } n = nor(n); if (nom === 'mmi') n = nor([0, n[1], n[2]]);
      let tx = nor(croix([0, 1, 0], n)), ty = croix(n, tx); const cr = cos(rot), sr = sin(rot);[tx, ty] = [tx.map((v, k) => v * cr + ty[k] * sr), ty.map((v, k) => v * cr - tx[k] * sr)];
      const b = P.length / 3; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const u = i / G, v = j / G, q = [0, 1, 2].map((k) => c[k] + tx[k] * (u - .5) * w + ty[k] * (v - .5) * h + n[k] * .5), t = tracer(peau, q, n.map((e) => -e), 1.2) || q, m = grad(peau, ...t, .035); P.push(...t.map((e, k) => e + m[k] * .008)); N.push(...m.slice(0, 3)); UV.push(u, v); }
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
const mech = (L, E, seg) => { const f = new Int16Array(L.length * (seg + 1) * 3); L.forEach((p, i) => p.forEach((v, k) => { f[i * (seg + 1) * 3 + k] = Math.round(v * 12000); })); return { n: L.length, seg, e: E.map((v) => +v.toFixed(4)), tab: { p: f } }; };

if (!isMainThread) parentPort.postMessage(TACHES[workerData]());
else {
  const t0 = Date.now(), noms = Object.keys(TACHES), res = await Promise.all(noms.map((n) => new Promise((ok, ko) => { const w = new Worker(new URL(import.meta.url), { workerData: n }); w.on('message', ok); w.on('error', ko); })));
  const parts = [], man = { oeil: OEIL, ro: RO, pieces: {} }; let off = 0;
  noms.forEach((nom, i) => { const { tab, ...d } = res[i]; for (const k in tab) { const b = Buffer.from(tab[k].buffer, tab[k].byteOffset, tab[k].byteLength), p = (4 - b.length % 4) % 4; d[k] = off; parts.push(b, Buffer.alloc(p)); off += b.length + p; } man.pieces[nom] = d; console.log(nom, d.n, d.ni ? d.ni / 3 + ' faces' : ''); });
  writeFileSync(new URL('../modele/adem.bin', import.meta.url), Buffer.concat(parts)); writeFileSync(new URL('../modele/adem.json', import.meta.url), JSON.stringify(man)); console.log((off / 1024 | 0) + ' Ko', Date.now() - t0, 'ms');
}
