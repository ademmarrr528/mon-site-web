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
const OEIL = [.325, 0, .560], RO = .232;
/* ouverture de l'œil en amande, coin extérieur un peu plus haut (mêmes formules dans js/avatar.js) */
const arc = (X, Y, w, h) => { const r = (w * w + h * h) / (2 * h); return hypot(X, Y - (h - r)) - r; };
const amande = (ex, ey) => { const X = .9957 * ex + .0932 * ey, Y = -.0932 * ex + .9957 * ey; return [arc(X, Y, .190, .092), arc(X, -Y, .190, .070), X, Y]; };
function crane(x, y, z) {
  const ax = abs(x);
  let d = ell(x, y - .40, z + .15, .775, .87, .93);
  d = smin(d, ell(x, y + .14, z - .03, .665, .84, .775), .25);
  d = smin(d, sph(ax - .350, y + .54, z - .02, .195), .32); d = smin(d, sph(ax - .235, y + .56, z - .33, .275), .28);                   // angle de la mâchoire
  d = smin(d, cap(ax, y, z, [.35, -.66, .12], [.09, -.94, .49], .185, .15), .24);
  d = smin(d, ell(x, y + .945, z - .525, .20, .135, .165), .20);              // menton
  d = smin(d, sph(ax - .425, y + .17, z - .50, .20), .26);                    // pommettes
  d = smin(d, cap(ax, y, z, [.10, .235, .735], [.50, .225, .53], .085), .16); // arcades
  d = smin(d, ell(x, y + .60, z - .60, .27, .21, .20), .20);
  return d;
}
/* lèvres fermées : deux bourrelets de part et d'autre de la ligne de la bouche, coin droit un peu relevé */
const YL = (x) => -.628 + .42 * x * x + .045 * x - .010 * exp(-x * x / .0016) + .006 * exp(-((abs(x) - .06) ** 2) / .0014);
const HU = (x) => .074 * max(0, 1 - (x / .245) ** 2) ** .75 * (1 - .20 * exp(-x * x / .0011)), HL = (x) => .098 * max(0, 1 - (x / .225) ** 2) ** .62;
const levres = (x, y) => { const yl = YL(x), v = y - yl, bord = max(0, 1 - (x / .255) ** 2) ** .5; if (v >= 0) { const h = HU(x), u = v / (h + .016); return u < 1 ? .043 * bord * (u < .4 ? sin(u / .4 * PI / 2) ** .75 : (1 - ((u - .4) / .6) ** 2) ** 1.25) : 0; } const h = HL(x), u = -v / (h + .020); return u < 1 ? .060 * bord * (u < .4 ? sin(u / .4 * PI / 2) ** .75 : (1 - ((u - .4) / .6) ** 2) ** 1.25) : 0; };
function peau(x, y, z) {
  const ax = abs(x); let d = crane(x, y, z);
  if (z > .15) { const ex = ax - OEIL[0], ey = y - OEIL[1], ez = z - OEIL[2]; d = smax(d, -ell(ex + .02, ey - .01, ez - .36, .24, .15, .17), .15); d = smin(d, sph(ex, ey, ez, RO + .026), .10);
    const [u, l] = amande(ex, ey), o2 = max(u, l), d0 = d; if (ez > 0) { if (ey > -.02) d = smax(d, -(hypot((u - .044) * .8, d0) - .012 * ss(-.02, .05, ey)), .030); d = smax(d, -max(o2, -ez + .03), .018); } }
  // nez droit et fin
  let n = cap(x, y, z, [0, .12, .755], [0, -.27, .955], .042, .070); n = smin(n, ell(x, y + .315, z - .965, .088, .078, .088), .07); n = smin(n, ell(ax - .092, y + .335, z - .885, .060, .052, .076), .05);
  d = smin(d, n, .085); d = smax(d, -ell(ax - .046, y + .392, z - .945, .028, .020, .042), .022);
  if (z > .3 && y < -.42) { d = smax(d, -cap(x, y, z, [0, -.45, .935], [0, -.535, .915], .018), .035); d -= levres(x, y) * ss(.35, .6, z); d = smax(d, -ell(x, y + .795, z - .87, .12, .035, .06), .07); d = smax(d, -sph(ax - .262, y - YL(x < 0 ? -.262 : .262), z - .775, .020), .05); }
  // oreilles discrètes, près de la tête
  if (ax > .5 && abs(y + .12) < .5) { const px = ax - .735, pz = z + .05, u = px * .50 - pz * .866, v = px * .866 + pz * .50, w = y + .10 - .10 * u, e2 = hypot((u - .06) / .145, w / (w > 0 ? .235 : .25)), f = (e2 - 1) * .145;
    let o = max(f, abs(v) - .026) - .010; o = smin(o, hypot(f + .010, v - .018) - .034, .025); o = smax(o, -ell(u - .045, w + .005, v - .066, .088, .160, .078), .028); o = smin(o, hypot((hypot((u - .035) / .080, (w - .02) / .145) - 1) * .085, v - .010) - .014, .035); o = smin(o, sph(u + .038, w + .045, v - .040, .032), .04); o = smin(o, ell(u - .005, w + .222, v - .006, .062, .055, .034), .05); d = smin(d, o, .05); }
  d = smin(d, cap(x, y, z, [0, -.70, -.18], [0, -2.0, -.28], .405, .46), .13); d = smin(d, cap(ax, y, z, [.36, -.72, -.14], [.08, -1.72, .12], .05, .05), .10);
  return d;
}
const oeil = (x, y, z) => sph(abs(x) - OEIL[0], y - OEIL[1], z - OEIL[2], RO);

/* ligne d'implantation, selon l'angle autour de la tête (0 = devant) */
const LIGNE = [[0, .66], [.42, .65], [.74, .50], [.96, .26], [1.14, -.10], [1.30, -.16], [1.46, .06], [1.68, .20], [1.95, .06], [2.3, -.34], [PI, -.56]];
const ligne = (x, z) => { const a = atan2(abs(x), z + .05); for (let i = 1; i < LIGNE.length; i++) if (a <= LIGNE[i][0]) { const [a0, h0] = LIGNE[i - 1], [a1, h1] = LIGNE[i]; return mix(h0, h1, ss(0, 1, (a - a0) / (a1 - a0))); } return -.56; };
const calotte = (x, y, z) => { const h = ss(.1, .9, y), d = smin(ell(x, y - .42, z + .16, .80 + .05 * h, .93, .97), crane(x, y, z) - .035, .1), t = ligne(x, z) + .05; return smax(d, (t - y) * .7, .10) + .035 * (noise(x * 6, y * 6, z * 6) - .5); };

/* ---------- Doudoune ---------- */
function doudoune(x, y, z) {
  const ax = abs(x); let t = ell(x, y + 3.30, z + .22, 1.46, 1.78, 1.0);
  t = smin(t, cap(ax, y, z, [.45, -1.96, -.26], [1.50, -2.40, -.26], .42, .52), .30); t = smin(t, cap(ax, y, z, [1.54, -2.45, -.24], [1.86, -4.0, -.10], .49, .46), .12);
  const qy = y * 1.95 + .11 * ax * ax + .12 * z + .15, f = qy - floor(qy), b = 1 - abs(2 * f - 1) ** 3;
  t -= .125 * b - .03; t += .030 * (noise(x * 3.4, y * 6, z * 3.4) - .5) * (1.15 - b * .5); t += .014 * (noise(x * 8, y * 13, z * 8) - .5) * (1 - b);
  t = smax(t, .030 - ax - (z < .3 ? 1 : 0), .05);
  const cz = z + .20, a = atan2(ax, cz), h = (y + 1.62) / .46, ouv = ss(.70, .10, a), Rr = .70 + .13 * h + .12 * ouv, r = hypot(x * .96, cz * 1.02), haut = -1.02 - .46 * ss(.95, 0, a) + .05 * cos(a);
  let c = abs(r - Rr) - .130 - .05 * (1 - abs((((y + 2.05) / .33) % 1 + 1) % 1 * 2 - 1) ** 3); c = smax(c, y - haut, .16); c = smax(c, -2.05 - y, .1); c = smax(c, (.12 + .20 * max(0, h + .4)) - ax - (cz < 0 ? 2 : 0), .10); c += .026 * (noise(x * 4 + 9, y * 5, z * 4) - .5);
  t = smin(t, c * .85, .07); t = smax(t, -cap(x, y, z, [0, -1.0, -.18], [0, -2.0, -.24], .50, .52), .05); return smax(t, -4.05 - y, .04);
}
const tout = (x, y, z) => min(peau(x, y, z), calotte(x, y, z), doudoune(x, y, z), oeil(x, y, z));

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

/* ---------- Couleurs de la peau (les contours nets : lèvres, cils, sont peints dans le shader) ---------- */
const PEAU = [.545, .315, .205], ROUGE = [.60, .235, .165], POIL = [.026, .018, .015];
function couleur(x, y, z) {
  const ax = abs(x), c = [...PEAU], m = (k, t) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], k[i], cl(t)); };
  m([.60, .365, .245], .6 * ss(.1, .6, y) * ss(.2, .7, z)); m([.60, .365, .245], .5 * exp(-(x * x / .004 + (y + .05) ** 2 / .06)) * ss(.6, .8, z));
  m(ROUGE, .26 * exp(-((ax - .43) ** 2 / .030 + (y + .24) ** 2 / .022)) * ss(.2, .5, z)); m(ROUGE, .24 * exp(-(x * x + (y + .33) ** 2) / .012) * ss(.8, 1.0, z)); m(ROUGE, .40 * ss(.72, .86, ax) * ss(.2, .05, y) * ss(-.5, -.3, y));
  m([.36, .175, .115], .42 * exp(-((ax - OEIL[0]) ** 2 / .045 + (y - .045) ** 2 / .014)) * ss(.45, .65, z));
  const hl = y - ligne(x, z), oreille = ax > .70 && y < .13 && z < .12 ? 1 : 0; m(POIL, ss(-.07, .09, hl) * (1 - oreille) * .97); return c;
}

/* ---------- Outils mèches ---------- */
let g0 = 20261; const R = () => (g0 = g0 * 16807 % 2147483647) / 2147483647;
const tracer = (f, o, d, T = 3) => { let t = 0; for (let i = 0; i < 110; i++) { const v = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (v < .0006) break; t += v * .8; if (t > T) return null; } return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; };
const nor = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); }, croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const TACHES = {
  peau: () => piece(mailler((x, y, z) => max(peau(x, y, z), -1.92 - y), [-1.0, -1.98, -1.2], [1.0, 1.35, 1.15], .0185, .008), (p, n) => { const c = couleur(...p); return [sqrt(c[0]), sqrt(c[1]), sqrt(c[2]), ao(...p, n)]; }),
  calotte: () => piece(mailler(calotte, [-1.0, -.8, -1.25], [1.0, 1.45, 1.0], .036), (p, n) => [1, 1, 1, ao(...p, n)]),
  doudoune: () => piece(mailler(doudoune, [-2.5, -4.15, -1.5], [2.5, -.8, 1.25], .034, .012), (p, n) => [1, 1, 1, ao(...p, n)]),
  sourcils: () => { const L = []; for (const s of [-1, 1]) L.push([[.112, .202, .040], [.17, .218, .050], [.27, .244, .050], [.37, .260, .045], [.46, .250, .031], [.55, .200, .010]].map(([x, y, r]) => [tracer(peau, [s * x, y, 2], [0, 0, -1]) || [s * x, y, .7], r]));
    const F = L.map((p) => { const o = [], n = p.length - 1, cr = (a, b, c, e, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3); for (let i = 0; i <= 30; i++) { const u = i / 30 * n, k = min(n - 1, floor(u)), t = u - k, q = [max(0, k - 1), k, k + 1, min(n, k + 2)].map((j) => p[j]); o.push([[0, 1, 2].map((c) => cr(q[0][0][c], q[1][0][c], q[2][0][c], q[3][0][c], t)), max(.008, cr(q[0][1], q[1][1], q[2][1], q[3][1], t))]); } return o; });
    const f = (x, y, z) => { let d = 9; const pts = F[x < 0 ? 0 : 1]; for (let i = 1; i < pts.length; i++) d = min(d, cap(x, y, z, pts[i - 1][0], pts[i][0], pts[i - 1][1], pts[i][1])); return smax(d, peau(x, y, z) - .016, .024); };
    return piece(mailler(f, [-.66, .1, .35], [.66, .40, 1.0], .0105, .016), () => [1, 1, 1, 1]); },
  boucles: () => { const SEG = 28, B = [], E = [], NB = 1050;
    for (let i = 0; i < NB; i++) {
      const yy = 1 - 2 * (i + .5) / NB, a = i * 2.39996 + R() * .3, r = sqrt(1 - yy * yy), dir = [cos(a) * r, yy, sin(a) * r], p = tracer(calotte, [dir[0] * 2.6, .3 + dir[1] * 2.6, -.12 + dir[2] * 2.6], dir.map((v) => -v)); if (!p) continue;
      const hl = p[1] - ligne(p[0], p[2]); if (hl < .03) continue; if (abs(p[0]) > .68 && p[1] < .22 && p[2] > -.42 && p[2] < .30) continue; if (abs(p[0]) > .56 && p[1] < .36 && p[2] > -.10 && p[2] < .60) continue;
      const n = grad(crane, ...p), haut = ss(.25, .85, p[1]), avant = ss(.25, .75, p[2]) * ss(.42, .75, p[1]), L = mix(.15, .37, haut) * (.8 + R() * .4) + avant * .17, rad = mix(.042, .076, haut) * (.8 + R() * .4), tours = mix(1.3, 1.9, R()), sens = R() < .5 ? -1 : 1, ph = R() * 6.283, tomb = mix(.018, .040, R());
      let d = nor([n[0] + (R() - .5) * .6, n[1] * .8 + (R() - .5) * .5, n[2] + (R() - .5) * .6 + avant * .35]), c = p.map((v, k) => v - n[k] * .05); const pts = []; let touche = 0;
      for (let s = 0; s <= SEG; s++) { const t = s / SEG, w = nor(abs(d[1]) < .9 ? croix(d, [0, 1, 0]) : croix(d, [1, 0, 0])), u = croix(d, w), th = ph + sens * t * tours * 6.283, q = rad * ss(0, .22, t) * (1 - .25 * t); let P = [0, 1, 2].map((k) => c[k] + (w[k] * cos(th) + u[k] * sin(th)) * q); const dd = peau(...P); if (dd < .035 && t > .1) { touche++; const gg = grad(peau, ...P); P = P.map((v, k) => v + gg[k] * (.035 - dd)); } pts.push(...P);
        c = c.map((v, k) => v + d[k] * L / SEG); d = nor([d[0], d[1] - tomb - .034 * avant, d[2] + avant * .018]); }
      if (touche > 3 && abs(p[0]) > .48 && p[1] < .66 && p[2] > -.35) continue;
      B.push(pts); E.push(mix(.026, .037, haut) * (.85 + R() * .35));
    } return mech(B, E, SEG); },
  /* autocollants cousus sur la doudoune : [nom, x, y, largeur, hauteur, rotation] */
  stickers: () => { const S = [], P = [], N = [], UV = [], I = [], G = 14;
    const POSE = [['macaron', .62, -2.62, .44, .44, .10], ['mmi', -.62, -2.58, .52, .25, -.08], ['bac', -1.12, -2.95, .36, .39, .16], ['paris', 1.16, -3.02, .30, .40, -.12], ['ballon', -.52, -3.12, .28, .28, 0], ['damier', .56, -3.20, .34, .26, .12], ['manette', -1.66, -3.10, .34, .25, -.2], ['vinyle', 1.68, -3.16, .28, .28, 0], ['coccinelle', -.98, -2.40, .20, .22, .4], ['fleches', 1.02, -2.46, .22, .20, .1], ['coeur', -1.44, -2.55, .18, .18, -.2], ['curseur', .36, -2.98, .17, .19, .1]];
    for (const [nom, x, y, w, h, rot] of POSE) { const c = tracer(doudoune, [x, y, 2], [0, 0, -1], 4); if (!c) { console.log('raté', nom); continue; } let n = [0, 0, 0]; for (let i = 0; i < 40; i++) { const g2 = grad(doudoune, c[0] + (R() - .5) * w, c[1] + (R() - .5) * h, c[2]); n = n.map((v, k) => v + g2[k]); } n = nor([n[0], n[1] * .5, n[2]]);
      let tx = nor(croix([0, 1, 0], n)), ty = croix(n, tx); const cr = cos(rot), sr = sin(rot);[tx, ty] = [tx.map((v, k) => v * cr + ty[k] * sr), ty.map((v, k) => v * cr - tx[k] * sr)];
      const b = P.length / 3; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const u = i / G, v = j / G, q = [0, 1, 2].map((k) => c[k] + tx[k] * (u - .5) * w + ty[k] * (v - .5) * h + n[k] * .4), t = tracer(doudoune, q, n.map((e) => -e), 1.2) || q, m = grad(doudoune, ...t, .05); P.push(...t.map((e, k) => e + m[k] * .014)); N.push(...m.slice(0, 3)); UV.push(u, v); }
      const i0 = I.length; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = b + j * (G + 1) + i; I.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
      S.push({ nom, c: c.map((v) => +v.toFixed(3)), n: n.map((v) => +v.toFixed(3)), i0, ni: I.length - i0, v0: b, nv: (G + 1) ** 2, w, h }); }
    const zip = []; for (const s of [-1, 1]) for (let i = 0; i <= 90; i++) { const y = -1.40 - i * .029, h = (y + 1.62) / .46, x = s * (y > -1.95 ? .135 + .20 * max(0, h + .4) + .03 : .03 + .10 * ss(-2.15, -1.95, y)), t = tracer(doudoune, [x, y, 2], [0, 0, -1], 4) || [x, y, .5]; zip.push(...t.map((v) => +v.toFixed(3))); }
    return { liste: S, zip, oreille: tracer(peau, [2.4, -.10, .09], [-1, 0, 0], 4), tab: { p: new Float32Array(P), nr: new Float32Array(N), uv: new Float32Array(UV), i: new Uint16Array(I) }, n: P.length / 3, ni: I.length }; },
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
