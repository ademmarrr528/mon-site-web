/* =========================================================
   BRUMA : le chef d'orchestre
   1. scènes (décors, produit, premier plan)
   2. parcours : la position du produit à chaque endroit de la page
   3. boucle de rendu    4. interactions
   ========================================================= */
import * as T from 'three';
import { LETTRES } from './logo.js';
import { U, GLSL, creerProduit, studioEnv, CENTRE, DECAL } from './produit.js';
import { jouerIntro } from './intro.js';
import { vent, rafale } from './vent.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, fin = matchMedia('(pointer:fine)').matches;
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, doux = (t) => t * t * (3 - 2 * t);
const NOMS = ['Basalt', 'Bloom', 'Moss'];
history.scrollRestoration = 'manual';

/* ---------- 1. Scènes ---------- */
const cv = $('#scene'); let rendu;
try { rendu = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { document.documentElement.classList.remove('js'); $('#intro')?.remove(); throw new Error('WebGL indisponible : page affichée sans 3D'); }
rendu.autoClear = false; rendu.toneMapping = T.NeutralToneMapping; rendu.toneMappingExposure = 1.05;
let W, H, DPR = Math.min(devicePixelRatio, 1.75), AS;
const cam = new T.PerspectiveCamera(24, 1, .1, 200), VH = 10; cam.position.z = VH / 2 / Math.tan(12 * Math.PI / 180);
const fond = new T.Scene(), prod = new T.Scene(), devant = new T.Scene();

let nb = 0, prets; const pret = new Promise((r) => { prets = r; });
const gest = new T.LoadingManager(() => prets()); gest.onError = (u) => console.warn('image absente', u);
const ch = new T.TextureLoader(gest);
const tex = (n) => { const t = ch.load(`img/${n}.webp`); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return t; };
{ // bruit fractal en tuile, partagé par la brume et la brûlure
  const N = 256, d = new Uint8Array(N * N * 4), G = {}; const h = (x, y, p, s) => { const k = `${s},${((x % p) + p) % p},${((y % p) + p) % p}`; return G[k] ??= Math.random(); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = .5, p = 4; for (let o = 0; o < 6; o++) { const u = x / N * p, w = y / N * p, i = Math.floor(u), j = Math.floor(w), f = doux(u - i), g = doux(w - j); v += a * mix(mix(h(i, j, p, o), h(i + 1, j, p, o), f), mix(h(i, j + 1, p, o), h(i + 1, j + 1, p, o), f), g); a *= .5; p *= 2; } const q = (y * N + x) * 4; d[q] = d[q + 1] = d[q + 2] = borne((v - .5) * 1.7 + .5) * 255; d[q + 3] = 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uBruit.value = t;
}
const carre = new T.PlaneGeometry(2, 2);
const calque = (sc, ordre, frag, u, vert) => { const m = new T.Mesh(carre, new T.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: vert || 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${GLSL}varying vec2 v;${frag}`, transparent: ordre > 0, depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = ordre; sc.add(m); return m; };

const souris = { x: 0, y: 0, tx: 0, ty: 0 }, uPar = { value: new T.Vector2() }, uDef = { value: 0 };
calque(fond, 0, `uniform sampler2D t0,t1,t2,tA;uniform vec2 uPar;uniform float uDef;
vec2 cadre(vec2 p){float a=uR.x/uR.y,b=1.7778;p=(p-.5)*(a>b?vec2(1.,b/a):vec2(a/b,1.))*.93+.5+uPar*.012;p.y+=uDef*.03;return p;}
void main(){vec4 r=regne(v);vec2 p=cadre(v);vec3 c=vec3(0.);
 if(r.x>.002)c+=texture2D(t0,p).rgb*r.x; if(r.z>.002)c+=texture2D(t2,p).rgb*r.z;
 if(r.y>.002){vec3 b=texture2D(t1,p).rgb;vec2 q=cadre(v)+uPar*.012;float k=1.7778*.8;
  vec4 a=texture2D(tA,(q-vec2(-.03,.36))/vec2(.44,.44*1.7778*.8));vec2 z=(q-vec2(-.03,.36))/vec2(.44,.626);if(z.x<0.||z.x>1.||z.y<0.||z.y>1.)a=vec4(0.);
  vec2 y=(vec2(1.03-q.x,q.y)-vec2(0.,.30))/vec2(.36,.512);vec4 d=texture2D(tA,y);if(y.x<0.||y.x>1.||y.y<0.||y.y>1.)d=vec4(0.);
  vec2 y2=(vec2(1.02-q.x,q.y)-vec2(0.,.60))/vec2(.27,.384);vec4 d2=texture2D(tA,y2);if(y2.x<0.||y2.x>1.||y2.y<0.||y2.y>1.)d2=vec4(0.);
  b=mix(b,d2.rgb*vec3(.86,.72,.76),d2.a*.75);b=mix(b,d.rgb*vec3(1.02,.92,.95),d.a*.9);b=mix(b,a.rgb*vec3(1.06,.96,.97),a.a);c+=b*r.y;}
 c*=1.-uSombre*(1.-r.z*.0);
 float g=bruit(v*vec2(1.1,.8)+vec2(uTemps*.008,uTemps*.002))*.6+bruit(v*vec2(2.3,1.7)-vec2(uTemps*.013,0.))*.4;
 float f=smoothstep(.62,.05,v.y+(g-.5)*.5);vec3 fc=vec3(.60,.63,.68)*r.x+vec3(.93,.66,.66)*r.y+vec3(.90,.94,.93)*r.z;
 c=mix(c,fc*(.55+.75*g),f*.55*(1.-uSombre*.45));
 c+=r.w*vec3(1.,.62,.36)*(.6+1.5*bruit(v*7.+uTemps*.05));
 vec3 cl=vec3(.872,.88,.885)-.035*length(v-.5)+(bruit(v*3.)-.5)*.006;c=mix(c,cl,uClair);
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
 gl_FragColor=vec4(c,1.);}`, { t0: { value: tex('fond-0') }, t1: { value: tex('fond-1') }, t2: { value: tex('fond-2') }, tA: { value: tex('arbre') }, uPar, uDef });

/* sprites placés en coordonnées écran : x,y (-1..1), taille en fraction de hauteur */
const VS = 'varying vec2 v;uniform vec4 uP;uniform vec4 uUV;uniform float uRo,uAs;uniform vec2 uR;void main(){v=uUV.xy+uv*uUV.zw;vec2 p=position.xy*uP.zw;float c=cos(uRo),s=sin(uRo);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);gl_Position=vec4(uP.xy+p*vec2(uR.y/uR.x,1.),0.,1.);}';
const FS = 'uniform sampler2D tI;uniform vec4 uT;uniform float uTh;uniform vec3 uTe;void main(){vec4 r=regne(gl_FragCoord.xy/uR);vec4 c=texture2D(tI,v);float w=uTh<-.5?1.:dot(un3(uTh),r.xyz);c.rgb=mix(c.rgb,c.rgb*uTe,uT.x);c.rgb*=uT.y;c.rgb+=r.w*vec3(1.,.5,.25)*.8;c.a*=w*uT.a*(1.-uClair);if(c.a<.004)discard;gl_FragColor=c;}';
const sprite = (sc, ordre, t, th, w, h, uv = [0, 0, 1, 1]) => { const u = { tI: { value: t }, uP: { value: new T.Vector4(0, 0, w, h) }, uUV: { value: new T.Vector4(...uv) }, uRo: { value: 0 }, uT: { value: new T.Vector4(0, 1, 0, 1) }, uTh: { value: th }, uTe: { value: new T.Vector3(1.02, .55, .49) } }; const m = calque(sc, ordre, FS, u, VS); return { m, u, w, h }; };

/* lettres de pierre */
const tl = tex('logo-pierre');
const lettres = LETTRES.map((l) => { const a = (l.x + 20 - 4) / 572, b = (l.w + 8) / 572; return { ...sprite(fond, 1, tl, -1, 1, 1, [a, 0, b, 1]), cx: (l.x + l.w / 2 - 266) / 532, ww: (l.w + 8) / 532, c: l.x }; });
const largeurLogo = () => (AS > 1 ? Math.min(.76 * AS, 1.5) : .9 * AS), yLogo = .13; // en hauteurs d'écran

/* brume devant les lettres */
calque(fond, 3, `void main(){vec4 r=regne(v);float g=bruit(v*vec2(.9,1.)+vec2(-uTemps*.012,.3))*.65+bruit(v*vec2(2.6,2.)+vec2(uTemps*.02,.1))*.35;float f=smoothstep(.55,.0,v.y+(g-.5)*.55);vec3 c=vec3(.56,.59,.64)*r.x+vec3(.95,.68,.68)*r.y+vec3(.92,.95,.94)*r.z;gl_FragColor=vec4(c*(.7+.5*g),f*.5*(1.-uClair)*(1.-uSombre*.6));}`, {});

/* rochers de premier plan et éléments flottants, un jeu par finition */
const avant = [0, 1, 2].map((t) => sprite(fond, 4, tex('avant-' + t), t, 1, 1));
const TX = {}; const tx = (n) => TX[n] ||= tex(n);
const FLOT = [ // [image, finition, x, y, taille, profondeur 0.2–1, angle, vitesse, devant ?]
  ['roche-1', 0, -.80, .50, .17, .8, .3, .10], ['roche-3', 0, -.36, .72, .13, .3, .25, -.12], ['roche-4', 0, .40, .62, .085, .35, .8, .2], ['roche-1', 0, .84, .55, .15, .7, 2.2, -.1], ['roche-2', 0, .58, .30, .21, .6, .45, .06],
  ['roche-3', 0, -.56, .10, .24, 1, -.75, .05, 1], ['roche-4', 0, -.42, -.42, .08, .5, 0, .16, 1], ['roche-1', 0, .86, -.1, .13, .95, .9, -.08, 1],
  ['fleur-1', 1, -.50, .52, .085, .6, 0, .12], ['rose-4', 1, -.30, .34, .10, .5, .4, .08], ['fleur-1', 1, .82, .20, .11, .8, 1, -.1], ['rose-4', 1, .60, .56, .085, .4, 2, .1], ['fleur-2', 1, -.74, -.18, .075, .9, 2, .14, 1], ['fleur-1', 1, .20, -.52, .10, 1, 0, -.12, 1], ['fleur-2', 1, .72, -.44, .09, .9, 1, .1, 1],
  ['mousse-1', 2, -.34, .10, .13, .5, .2, .05], ['mousse-4', 2, .16, .48, .08, .35, 1, .1], ['mousse-1', 2, .86, .42, .12, .7, 2, -.06], ['mousse-4', 2, -.72, -.22, .10, .95, .5, .07, 1],
].map(([n, t, x, y, s, p, a, v, dv]) => ({ ...sprite(dv ? devant : fond, dv ? 8 : 2, tx(n), t, s, s), x, y, p, a, v, s }));
let gr = 9; const R = () => { gr = (gr * 16807) % 2147483647; return gr / 2147483647; };
const petales = Array.from({ length: 34 }, (_, i) => { const s = .008 + R() * .022; return { ...sprite(i % 3 ? devant : fond, i % 3 ? 9 : 2, tx('petale'), 1, s, s), x: R() * 2.6 - 1.3, y: R() * 2.6 - 1.3, p: .3 + s * 28, k: R() * 6, vx: .02 + R() * .05, vy: .03 + R() * .06, s }; });
petales.forEach((p, i) => { if (i % 5 === 0) p.u.uTe.value.set(1, .45, .7), p.u.uT.value.x = 1; });

/* vapeur au-dessus du bec */
const vap = sprite(devant, 7, null, -1, 1, 1);
vap.m.material.fragmentShader = `${GLSL}varying vec2 v;uniform vec4 uT;void main(){vec2 p=v*2.-1.;float g=bruit(v*vec2(.7,.5)+vec2(0.,-uTemps*.16))*.6+bruit(v*vec2(1.7,1.1)+vec2(uTemps*.03,-uTemps*.3))*.4;float y=v.y;float l=mix(.05,.75,y);float a=smoothstep(l,0.,abs(p.x+(g-.5)*y*1.3))*smoothstep(0.,.06,y)*smoothstep(1.,.35,y)*smoothstep(.32,.75,g+.18);gl_FragColor=vec4(vec3(.88,.91,.95),a*uT.a*.8);}`;

/* produits : le principal et deux jumeaux pour le choix final */
const STUDIO = new URLSearchParams(location.search).has('studio');
prod.environment = studioEnv(rendu);
const sol = new T.DirectionalLight('#fff', 1.4); sol.position.set(-3, 5, 6); prod.add(sol);
const P1 = creerProduit({ studio: STUDIO }), P2 = creerProduit(), P3 = creerProduit(); [P1, P2, P3].forEach((p) => { p.g.rotation.order = 'ZXY'; prod.add(p.g); });

/* ---------- 2. Parcours ---------- */
/* Chaque étape : section, avancée en hauteurs d'écran, puis ce qui change.
   x,y : place à l'écran (-1..1)   s : hauteur du produit / écran   fy : point du produit placé en x,y
   rz,ry,rx : rotations   ex : démontage   comp : puce assemblée   fin : finition 0→2   cl : fond clair */
let pistes = {}, haut = {}, choix = 1;
function parcours() {
  const mob = AS < .85, d = (a, b) => (mob ? b : a), lying = mob ? .235 : Math.min(.42, AS * .235), T0 = 2.6;
  const E = [
    ['top', 0, { x: d(.10, .12), y: -.10, s: d(.60, .46), fy: T0, rz: -.09, ry: -.25, rx: .02, ex: 0, comp: 1, fin: 0, cl: 0, so: 0, ec: 0, la: 1, ro: 1, av: 1, vis: 1, li: 0, pk: 0, ha: 1 }],
    ['top', .75, { ry: .25, ec: .55, la: 1, y: -.08, av: 1, s: d(.64, .5), x: d(.10, .12) }],
    ['top', 1.35, { la: 0, ec: 1.3, av: 0, ro: .9 }],
    ['wake', 0, { x: d(.12, .34), y: -.42, s: d(.98, .72), fy: 3.4, ry: .45, rz: -.10, so: 0, ro: .55 }],
    ['wake', .75, { x: d(.12, .34), y: -.40, s: d(1.02, .74), fy: 3.4, ry: -.2, rz: -.10, so: .25, ro: .3 }],
    ['anatomy', -.12, { x: 0, y: -.12, s: d(.5, .4), fy: 2.6, rz: -1.2, ry: .3, so: .62, ro: 0, ex: 0 }],
    ['anatomy', .35, { x: 0, y: d(-.14, -.2), s: d(lying, .34), fy: 2.6, rz: d(-1.45, -.9), ry: .12, ex: 0 }],
    ['anatomy', 1.35, { fy: 5.55, ex: 1, ry: .32, rx: .1, rz: d(-1.5, -.76), s: lying, so: .55 }],
    ['anatomy', 2.45, { fy: 5.55, ex: 1, ry: .5, rx: .12, rz: d(-1.42, -.7), s: lying, comp: 1, x: 0, y: d(-.14, -.2), so: .6 }],
    ['anatomy', 2.75, { comp: 0 }],
    ['chip', .15, { x: d(.42, .12), y: d(0, -.3), s: d(2.5, 1.7), fy: 6.6, rz: -.42, ry: -.22, rx: .02, so: .97, ex: 1, comp: .06 }],
    ['chip', 1.15, { s: d(2.75, 1.8), comp: 1, rz: -.36, ry: .05, fy: 6.6, ex: 1, x: d(.42, .12), y: d(.02, -.3), so: .97 }],
    ['chip', 1.55, { s: d(2.65, 1.75), rz: -.34, ry: .1, fy: 6.6, ex: 1, so: .9, x: d(.42, .12), y: d(.02, -.3) }],
    ['chip', 2.35, { s: d(.95, .7), fy: 3.9, ex: .55, rz: -.2, ry: -.15, so: .3, ro: 0, x: d(.46, .3), y: -.05 }],
    ['finishes', -.35, { s: d(.64, .46), fy: T0, ex: 0, x: d(.48, .42), y: d(.02, .16), rz: -.13, ry: -.3, rx: 0, so: 0, ro: 1, av: 0 }],
    ['finishes', .15, { av: 1, fin: 0, ry: .1 }], ['finishes', .85, { fin: 0, ry: .3 }],
    ['finishes', 1.5, { fin: 1, ry: 6.1 }], ['finishes', 2.3, { fin: 1, ry: 6.5 }],
    ['finishes', 2.95, { fin: 2, ry: 12.35 }], ['finishes', 3.5, { fin: 2, ry: 12.5, y: d(.04, .16), cl: 0, av: 1, vis: 1 }],
    ['lens', -.45, { y: 1.75, cl: .55, av: 0, fin: 2 }], ['lens', -.449, { x: d(.42, .3), y: -1.9, s: d(.92, .62), rz: .5, ry: 12.45, fy: 2.7, fin: 0, vis: 1 }],
    ['lens', -.2, { cl: 1 }],
    ['lens', .1, { x: d(.42, .3), y: d(-.05, -.32), rz: .5, ry: 12.5 }], ['lens', 1, { y: d(.02, -.26), rz: .42, ry: 12.62, x: d(.42, .3) }],
    ['lens', 2.05, { y: 2.1, rz: .42, vis: 1 }], ['lens', 2.06, { vis: 0 }],
    ['pods', -1, { vis: 0 }], ['pods', -.99, { vis: 1, x: d(.52, .3), y: -2.6, s: d(1.15, .82), rz: -.07, ry: 12.2, fy: 3.4, fin: 2, li: 1 }],
    ['pods', .05, { y: d(-.12, -.62), ry: 12.5 }], ['pods', 1.15, { y: d(-.08, -.6), ry: 12.75, s: d(1.15, .82), rz: -.09, x: d(.52, .3), li: 1 }],
    ['reserve', -.15, { y: 2.3, cl: 1 }], ['reserve', -.14, { fin: 0, li: 0, vis: 0, ro: 1, av: 1 }],
    ['reserve', .12, { cl: 0, vis: 0 }], ['reserve', .13, { vis: 1, x: d(.36, .3), y: -.25, s: .06, rz: -.03, ry: 12.3, fy: T0 }],
    ['reserve', 1.15, { s: d(.34, .26), y: -.16, x: d(.3, .2), pk: 0, ry: 12.6 }],
    ['reserve', 1.95, { pk: 1, s: d(.60, .38), y: d(.10, .08), rz: -.05, ry: 12.4, fy: T0, vis: 1, la: 0 }], ['reserve', 3.05, { pk: 1, y: d(.10, .08), s: d(.60, .38), ry: 12.75, ec: 1.2, av: 1 }],
    ['end', -1.06, { pk: 1 }], ['end', -1.05, { pk: 0, fin: choix, la: 1, ec: .95, x: d(.1, .06), y: .55, s: d(.6, .44), rz: -.05, ry: 12.2, so: 0, ro: 1, av: 1 }],
    ['end', .5, { y: -.02, ec: .5, ry: 12.6 }], ['end', 1.1, { y: -.05, ec: .34, ry: 12.8, s: d(.62, .46), x: d(.08, .06) }],
  ];
  pistes = {}; haut = {};
  for (const id of ['top', 'wake', 'anatomy', 'chip', 'finishes', 'lens', 'pods', 'reserve', 'questions', 'end', 'spec']) haut[id] = document.getElementById(id).getBoundingClientRect().top + scrollY;
  // une valeur non précisée garde celle de l'étape d'avant
  const v0 = {}; for (const [id, f, v] of E) { Object.assign(v0, v); const y = haut[id] + f * H; for (const k in v0) (pistes[k] ||= []).push([y, v0[k]]); }
  for (const k in pistes) for (let i = 1; i < pistes[k].length; i++) if (pistes[k][i][0] < pistes[k][i - 1][0]) pistes[k][i][0] = pistes[k][i - 1][0] + .01;
}
const lire = (k, y) => { const p = pistes[k]; if (y <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (y < p[i][0]) { const a = p[i - 1], b = p[i]; return mix(a[1], b[1], doux((y - a[0]) / (b[0] - a[0]))); } return p[p.length - 1][1]; };

function taille() {
  W = innerWidth; H = cv.clientHeight || innerHeight; AS = W / H; rendu.setPixelRatio(DPR); rendu.setSize(W, H, false); cam.aspect = AS; cam.updateProjectionMatrix(); U.uR.value.set(W * DPR, H * DPR); parcours();
  const lw = Math.max(1, AS / 1.05);
  avant.forEach((a) => { a.w = lw; a.h = lw * .35; });
}

/* ---------- 3. Boucle ---------- */
let entree = 0, sB = 0, tenu = false, tSouf = 0, survol = 1, y = 0, vy = 0, der = 0; const cols = [1 / 3, 1 / 3, 1 / 3], liq = new T.Color('#1d6a72'), liqV = new T.Color('#1d6a72');
const v3 = new T.Vector3(), jauge = $('.jauge i'), nav = $('.nav'), loupe = $('#loupe'), lp = { x: 0, y: 0, o: 0 };
const pieces = $$('#pieces li').map((e) => ({ e, n: e.dataset.p, c: e.dataset.c })), tags = $$('#tags span'), ronds = $$('.rond').map((e) => ({ e, img: e.firstElementChild })), poids = $('#poids'), elCols = $('#cols'), bCols = $$('#cols button'), bVote = $('.vote__b'), choixEl = $('.choix'), bChoix = $$('.choix button');
const texte = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const projeter = (P, n, dx = 0) => { v3.set(dx, CENTRE[n] + P.P[n].position.y, 0).applyMatrix4(P.g.matrixWorld).project(cam); return [(v3.x * .5 + .5) * W, (-v3.y * .5 + .5) * H]; };
function placer(P, x, yy, s, fy, rx, ry, rz) { const k = s * VH / 5.2; P.g.scale.setScalar(k); P.g.rotation.set(rx, ry, rz); v3.set(0, fy * k, 0).applyEuler(P.g.rotation); P.g.position.set(x * VH / 2 * AS - v3.x, yy * VH / 2 - v3.y, -v3.z); }

function image(t, dt) {
  y = lenis ? lenis.animatedScroll : scrollY; vy = mix(vy, (y - der) / Math.max(dt, .001) / H, .15); der = y;
  const L = (k) => lire(k, y), a = 1 - Math.exp(-dt * 5);
  souris.x += (souris.tx - souris.x) * a; souris.y += (souris.ty - souris.y) * a; U.uTemps.value = t;
  uPar.value.set(souris.x, souris.y); uDef.value = Math.sin(t * .1) * .1;
  const fi = L('fin'), cl = L('cl'), pk = L('pk'), ec = L('ec'), la = L('la'), ro = L('ro'), av = L('av'), ex = L('ex');
  U.uClair.value = cl; U.uSombre.value = L('so'); U.uDe.value = Math.min(1, Math.floor(fi)); U.uVers.value = U.uDe.value + 1; U.uM.value = fi - U.uDe.value;

  // souffle maintenu
  sB += ((tenu ? 1 : 0) - sB) * (1 - Math.exp(-dt * (tenu ? 2.2 : 1.6))); if (tenu) tSouf += dt;
  const uS = P1.uSouffle; uS.value = sB;

  // produit principal
  const nx = souris.x * .06, ny = souris.y * .04; let x = L('x'), yy = L('y') - (1 - entree) * 1.5, s = L('s'); const rz = L('rz'), ry = L('ry'), fl = Math.sin(t * .9) * .008 * (1 - cl * .4);
  // trois colonnes
  let c0 = 0;
  if (pk > .001) {
    for (let i = 0; i < 3; i++) cols[i] += ((AS < .85 ? (i === survol ? .44 : .28) : (i === survol ? .5 : .25)) - cols[i]) * a;
    const b1 = cols[0], b2 = cols[0] + cols[1]; const k1 = doux(borne(pk * 1.7)), k2 = doux(borne(pk * 1.7 - .6)); U.uB1.value = mix(1.2, b1, k1); U.uB2.value = mix(1.3, b2, k2);
    const cx = [b1 / 2, (b1 + b2) / 2, (b2 + 1) / 2]; c0 = cx[0] * 2 - 1; x = mix(x, c0, k1); const kk = (i) => (i === survol ? 1.08 : .9);
    s *= mix(1, kk(0), k1);
    placer(P2, mix(cx[1] * 2 + .3, cx[1] * 2 - 1, k1), yy + fl * -1.4, s / mix(1, kk(0), k1) * kk(1), 2.6, 0, ry + .1 + nx, rz); placer(P3, mix(1.6, cx[2] * 2 - 1, k2), yy + fl, s / mix(1, kk(0), k1) * kk(2), 2.6, 0, ry + .15 + nx, rz);
    P2.g.visible = P3.g.visible = true; for (const p of [P2, P3]) { p.poser(0, 1); p.uH.value = 1; }
    const vu = pk > .93 && y < haut.questions - H * .15; elCols.classList.toggle('vu', vu); bVote.classList.toggle('vu', vu); const bo = [0, b1, b2, 1]; bCols.forEach((e, i) => { e.style.left = bo[i] * 100 + '%'; e.style.width = (bo[i + 1] - bo[i]) * 100 + '%'; });
    if (vu) bVote.style.left = borne(cx[survol] * 100, AS < .85 ? 30 : 0, AS < .85 ? 70 : 100) + '%';
  } else { U.uB1.value = U.uB2.value = 9; P2.g.visible = P3.g.visible = false; elCols.classList.remove('vu'); bVote.classList.remove('vu'); }
  P1.g.visible = L('vis') > .5; P1.poser(ex, L('comp')); placer(P1, x, yy + fl, s, L('fy'), L('rx') - ny, ry + nx, rz + Math.sin(t * .6) * .008);
  const re = mix(.86 + .14 * Math.sin(t * 1.7), 1.5, sB); P1.uH.value = L('ha') * re * entree; liqV.lerp(liq, a); P1.uLiq.value.set(liqV.r, liqV.g, liqV.b, borne(L('li') * 1.4 - .2));
  prod.environmentIntensity = mix(.85, 1.25, cl) + (fi > 1.5 ? .15 : 0); sol.intensity = mix(1.1, 2.4, Math.max(cl, borne(fi)));

  // lettres
  const lw = largeurLogo(); lettres.forEach((l, i) => { const k = ec, e = k * (1 + Math.abs(l.cx) * .6); const px = l.cx * lw * (1 + e * .95), h = lw * 141 / 532 / 2; l.u.uP.value.set(px / AS * 2 + souris.x * .012, yLogo + (y > haut.reserve ? .02 : k * .16) - souris.y * .012 + Math.sin(t * .7 + i) * .004, l.ww * lw, h * 2 * (1 + e * .12)); l.u.uP.value.z *= (1 + e * .12); l.u.uRo.value = l.cx * k * -.12; l.u.uT.value.set(borne(1 - Math.abs(fi - 1)), .74 + .10 * borne(fi), 0, (lettresVues ? 1 : 0) * borne(la) * (1 - borne((ec - .7) * 1.8) * (y < haut.reserve ? 1 : 0))); });

  // rochers, fleurs, pétales
  const arrive = 1 - Math.pow(1 - entree, 3), dy = (y < haut.anatomy ? y / H * .28 : y > haut.end - H ? (y - haut.end) / H * .2 : y > haut.reserve - H ? (y - haut.reserve - 2 * H) / H * .12 : (y - haut.finishes - H * 1.5) / H * .10);
  for (const f of FLOT) { const ec2 = (1 - arrive) * 1.4; f.u.uP.value.set(f.x * (1 + ec2) + souris.x * f.p * .06, f.y * (1 + ec2) + dy * f.p - souris.y * f.p * .08 + Math.sin(t * .5 + f.x * 9) * .018 * f.p, f.s, f.s); f.u.uRo.value = f.a + t * f.v * .6; f.u.uT.value.w = ro * arrive; }
  for (const p of petales) { p.y -= (p.vy + Math.max(0, vy) * -.12 * p.p) * dt; p.x += (p.vx + Math.sin(t + p.k) * .03) * dt; if (p.y < -1.3) p.y += 2.6; if (p.y > 1.3) p.y -= 2.6; if (p.x > 1.3) p.x -= 2.6; p.u.uP.value.set(p.x + souris.x * p.p * .05, p.y - souris.y * p.p * .06, p.s, p.s * (.35 + .65 * Math.abs(Math.cos(t * .9 + p.k)))); p.u.uRo.value = p.k + t * .7; p.u.uT.value.w = ro; }
  avant.forEach((s2) => { s2.u.uP.value.set(souris.x * .03, -1 + s2.h * .98 - (1 - av) * .9 - (1 - arrive) * .7 - Math.max(0, ec < .9 && y < haut.wake ? ec : 0) * .12 - souris.y * .03, s2.w * 1.05, s2.h * 1.05); s2.u.uT.value.w = borne(av * 1.5); }); avant[0].u.uT.value.y = .6;
  if (sB > .01) { P1.g.updateMatrixWorld(); v3.set(0, 5.25, 0).applyMatrix4(P1.g.matrixWorld).project(cam); vap.u.uP.value.set(v3.x + .02, v3.y + .42, .36, .42); } vap.u.uT.value.w = sB; vap.m.visible = sB > .01;

  interfaceDom(t, dt, cl, pk, fi, ex, ro);
  const cache = y > haut.questions + 2 && y + H < haut.end - 40;
  if (!cache) { rendu.clear(); rendu.render(fond, cam); rendu.clearDepth(); rendu.render(prod, cam); rendu.render(devant, cam); }
}

function interfaceDom(t, dt, cl, pk, fi, ex) {
  const max = document.documentElement.scrollHeight - innerHeight; jauge.style.transform = `translateY(${borne(y / max) * 63}px)`;
  const clair = (cl > .5 && y < haut.reserve) || (pk < .5 && fi > 1.6 && y < haut.questions) || (y > haut.end - 60 && choix === 2); nav.dataset.ton = clair ? 'clair' : 'sombre';
  const vC = y > haut.finishes - H * .25 && y < haut.lens - H * .75; choixEl.classList.toggle('vu', vC); bChoix.forEach((b, i) => b.classList.toggle('on', Math.round(fi) === i));
  if (y < haut.anatomy + H) { texte($m1, String(Math.round(mix(24, 210, sB)))); texte($m2, tSouf.toFixed(1)); souffle.style.setProperty('--b', borne(tSouf / 4)); if (!tenu && tSouf > 0) tSouf = Math.max(0, tSouf - dt * 2.5); }

  // légendes des neuf pièces, accrochées à la 3D
  const actif = y > haut.anatomy && y < haut.chip + H * .2;
  if (actif || pieces.vis) { pieces.vis = actif; P1.g.updateMatrixWorld(); const mob = AS < .85, r = (y - haut.anatomy) / H;
    pieces.forEach((p, i) => { const o = actif ? borne((r - 1.0 - i * .07) * 5) * borne((2.55 - r) * 5) : 0; if (o) { let [px, py] = projeter(P1, p.n); const hautC = p.c === 'h' || p.c === 'H', loin = p.c === 'H' || p.c === 'B', dd = p.n === 'chassis' ? -14 : p.n === 'carte' ? 16 : 0; const e = H * .052, lg = (loin ? H * .14 : H * .055) + (p.n === 'batterie' ? 10 : 0); px += dd * W / 1440; const hb = p.hb ||= p.e.offsetHeight; if (mob) { const bas = 92; const lx = Math.min(px + 9, W - 134); p.e.style.setProperty('--h', bas - 24 + 'px'); p.e.style.setProperty('--dx', px - lx + 'px'); p.e.style.transform = `translate(${lx}px,${py + bas}px)`; } else { p.e.style.setProperty('--h', lg + hb - 2 + 'px'); p.e.style.transform = `translate(${Math.min(px + 9, W - 146)}px,${hautC ? py - e - lg - hb : py + e + lg}px)`; } } const montre = !mob || i === Math.floor(borne((r - 1.05) / 1.4, 0, .999) * 9); p.e.style.opacity = mob ? (montre ? borne(o * 9) && borne((r - 1) * 5) * borne((2.55 - r) * 5) : 0) : o; }); }

  // loupe
  const rL = (y - haut.lens) / H, oL = borne((rL + .02) * 6) * borne((1.3 - rL) * 6);
  if (oL > 0 && P1.g.visible) { P1.g.updateMatrixWorld(); const auto = 2.75 + Math.sin(t * .7) * 1.05; v3.set(0, auto, 0).applyMatrix4(P1.g.matrixWorld).project(cam); let bx = (v3.x * .5 + .5) * W, by = (-v3.y * .5 + .5) * H; if (fin && souris.px !== undefined && performance.now() - souris.quand < 6000) { bx = souris.px; by = souris.py; } const k = 1 - Math.exp(-dt * 8); if (!lp.o) { lp.x = bx; lp.y = by; } lp.x += (bx - lp.x) * k; lp.y += (by - lp.y) * k; lp.o = oL;
    const rr = loupe.offsetWidth / 2; loupe.style.transform = `translate(${lp.x}px,${lp.y}px) scale(${.4 + .6 * oL})`; loupe.style.opacity = oL; U.uLoupe.value.set(lp.x * DPR, (H - lp.y) * DPR, rr * (.4 + .6 * oL) * DPR);
    let best = null, bd = rr * 1.0; for (const g of tags) { const [px, py] = projeter(P1, g.dataset.p), d = Math.hypot(px - lp.x, py - lp.y); if (d < bd) { bd = d; best = g; } } tags.forEach((g) => g.classList.toggle('on', g === best));
  } else if (lp.o) { lp.o = 0; loupe.style.opacity = 0; U.uLoupe.value.z = 0; }

  if (cl > .5) { for (const r of ronds) { const b = r.img.getBoundingClientRect(); if (b.top < H * 1.2 && b.bottom > -80) r.e.style.setProperty('--r', calme ? 1 : doux(borne((H * 1.05 - b.top) / (H * .62)))); }
    const bp = poids.getBoundingClientRect(); if (bp.top < H * 1.3 && bp.bottom > 0) texte(poids, String(calme ? 59 : Math.round(59 * doux(borne((H - bp.top) / (H * .62)))))); }
}

/* ---------- 4. Interactions ---------- */
const $m1 = $('#m-coil'), $m2 = $('#m-souffle'), souffle = $('.souffle');
let lenis = null, lettresVues = false;
if (!calme && window.Lenis) { lenis = new window.Lenis({ lerp: .09, wheelMultiplier: .9 }); lenis.on('scroll', () => {}); }
const aller = (v, o = {}) => (lenis ? lenis.scrollTo(v, { duration: 1.8, ...o }) : scrollTo({ top: v }));
const CIBLE = { '#top': 0, '#anatomy': 1.35, '#finishes': .5, '#pods': .3, '#reserve': 2.3, '#questions': 0 };
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const h = a.getAttribute('href'), s = $(h); if (!s) return; e.preventDefault(); aller(haut[h.slice(1)] + (CIBLE[h] || 0) * H, { duration: 2.4 }); });

let yN = 0; addEventListener('scroll', () => { const n = scrollY; if (Math.abs(n - yN) > 6) { nav.classList.toggle('cache', n > yN && n > H * .3); yN = n; } }, { passive: true });
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; souris.px = e.clientX; souris.py = e.clientY; souris.quand = performance.now(); if (!calme) { souris.tx = e.clientX / W * 2 - 1; souris.ty = e.clientY / H * 2 - 1; } }, { passive: true });
nav.addEventListener('focusin', () => nav.classList.remove('cache'));

const tenir = (v) => { tenu = v; souffle.classList.toggle('tenu', v); rafale(v ? 1 : 0); };
souffle.addEventListener('pointerdown', (e) => { souffle.setPointerCapture(e.pointerId); tenir(true); }); ['pointerup', 'pointercancel', 'blur'].forEach((n) => souffle.addEventListener(n, () => tenir(false)));
souffle.addEventListener('contextmenu', (e) => e.preventDefault());
souffle.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tenir(true); } }); souffle.addEventListener('keyup', () => tenir(false));

bChoix.forEach((b, i) => b.addEventListener('click', () => aller(haut.finishes + [.5, 1.9, 3.25][i] * H, { duration: 1.6 })));
const selection = (i, valider) => { survol = i; texte(bVote, `Reserve ${NOMS[i]}, €49`); if (valider || !fin) { choix = i; } else choix = i; bCols.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); $('.fin').classList.toggle('noir', i === 2); parcours(); };
bCols.forEach((b, i) => { b.addEventListener('click', () => selection(i, true)); b.addEventListener('focus', () => selection(i)); if (fin) b.addEventListener('pointermove', () => { if (survol !== i) selection(i); }); });
const radio = (l, f) => l.forEach((b, i) => { b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1; const ok = (k) => { l.forEach((c, j) => { c.setAttribute('aria-checked', j === k); c.tabIndex = j === k ? 0 : -1; }); f?.(k); }; b.addEventListener('click', () => ok(i)); b.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const k = (i + d + l.length) % l.length; l[k].focus(); ok(k); } }); });
radio($$('.carte button'), (i) => liq.set(['#1d6a72', '#8f2a12', '#e08a1c'][i])); radio($$('.doses button'));
let tT; $$('[data-reserver]').forEach((b) => b.addEventListener('click', () => { const t = $('#toast'); t.textContent = `${NOMS[choix]} is a concept. Nothing is for sale, but thanks for asking.`; t.classList.add('vu'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('vu'), 3800); }));
const son = $('.son'); son.addEventListener('click', () => { const on = son.getAttribute('aria-pressed') !== 'true'; son.setAttribute('aria-pressed', on); vent(on); });
document.addEventListener('visibilitychange', () => { if (son.getAttribute('aria-pressed') === 'true') vent(!document.hidden); });
$$('details').forEach((d) => d.addEventListener('toggle', () => { lenis?.resize(); parcours(); }));

const vus = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting && ouvert) { e.target.classList.add('vu'); } else if (!e.isIntersecting && e.boundingClientRect.top > 0) e.target.classList.remove('vu'); }), { rootMargin: '0px 0px -7% 0px' });
let ouvert = false;
const ouvrir = () => { ouvert = true; $$('.rv,.fd').forEach((e) => vus.observe(e)); nav.classList.remove('attente'); document.body.classList.remove('fige'); lenis?.start(); };

taille(); let largeur = innerWidth; addEventListener('resize', () => { if (!fin && innerWidth === largeur) return; largeur = innerWidth; taille(); }); document.fonts?.ready.then(parcours); addEventListener('load', parcours);
const h0 = performance.now(); let av0 = h0, lent = 0, nImg = 0;
const boucle = (n) => { requestAnimationFrame(boucle); if (STUDIO || window.__pause) return; const dt = Math.min(.06, (n - av0) / 1000); av0 = n; lenis?.raf(n); image((n - h0) / 1000, dt);
  if (++nImg > 90 && DPR > 1 && !document.hidden) { lent = mix(lent, dt, .05); if (lent > .03) { DPR = Math.max(1, DPR - .35); lent = 0; nImg = 0; taille(); } } };
requestAnimationFrame(boucle);

const entrer = (d = 1.9) => window.gsap.to({ v: 0 }, { v: 1, duration: d, ease: 'expo.out', onUpdate() { entree = this.targets()[0].v; } });
if (STUDIO || calme || location.hash || new URLSearchParams(location.search).has('direct')) {
  $('#intro').remove(); lettresVues = true; entree = 1; ouvrir(); const h = location.hash; if (h && haut[h.slice(1)] !== undefined) scrollTo(0, haut[h.slice(1)] + (CIBLE[h] || 0) * H);
} else {
  scrollTo(0, 0); document.body.classList.add('fige'); nav.classList.add('attente'); lenis?.stop();
  const cible = () => ({ w: largeurLogo() * H * 572 / 532, x: W / 2, y: H / 2 * (1 - yLogo) });
  const secours = new Promise((r) => setTimeout(r, 9000));
  const tli = jouerIntro({ cible, pret: Promise.race([pret, secours]), fin: () => { lettresVues = true; ouvrir(); if (!entree) entrer(); } });
  tli.add(() => entrer(2.4), 'casse+=1.6');
}
/* Crochets utilisés par outils/ (photos macro et contrôles) */
window.__bruma = { pret, haut: () => haut, H: () => H, pose: (yy, t = 3) => { window.__pause = true; if (lenis) lenis.scrollTo(yy, { immediate: true, force: true }); else scrollTo(0, yy); entree = 1; for (let i = 0; i < 3; i++) image(t, .5); },
  macro: (o) => { scene2(o); } };
function scene2(o) { P1.g.visible = true; P2.g.visible = P3.g.visible = false; P1.poser(o.ex || 0, 1); placer(P1, o.x || 0, o.y || 0, o.s, o.fy, o.rx || 0, o.ry || 0, o.rz || 0); P1.uH.value = o.h ?? 0; U.uTemps.value = 2; if (o.liq) { const c = new T.Color(o.liq); P1.uLiq.value.set(c.r, c.g, c.b, 1); } for (const n in P1.P) P1.P[n].visible = !o.seul || o.seul.includes(n); prod.environmentIntensity = o.env || 1; sol.intensity = o.sol ?? .8; prod.background = new T.Color(o.bg || '#050506'); rendu.clear(); rendu.render(prod, cam); }
