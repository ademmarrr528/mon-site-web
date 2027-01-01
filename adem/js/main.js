/* =========================================================
   Le chef d'orchestre du portfolio
   1. contenus   2. scènes   3. parcours (où est le personnage à chaque endroit de la page)
   4. boucle de rendu   5. interactions
   ========================================================= */
import * as T from 'three';
import { LETTRES } from './logo.js';
import { U, GLSL, bruitFractal, objectif } from './decor.js';
import { creerAvatar, studio } from './avatar.js';
import { creerCarte } from './carte.js';
import { creerNuee } from './nuee.js';
import { creerGalerie } from './galerie.js';
import { jouerIntro } from './intro.js';
import { vent } from './vent.js';
import { CONTACT } from './reglages.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, fin = matchMedia('(pointer:fine)').matches, leger = !fin || Math.min(innerWidth, innerHeight) < 600;
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, doux = (t) => t * t * (3 - 2 * t), pas = (a, b, v) => doux(borne((v - a) / (b - a)));
const RACINE = document.documentElement.dataset.racine ?? '../', chemin = (p) => RACINE + p;
history.scrollRestoration = 'manual';

/* ---------- 1. Contenus tirés de js/projets.js ----------
   P : tous les projets, les couvertures en hauteur d'abord   V : les vedettes, présentées une par une sur la carte, en trois vues chacune */
const deux = (n) => String(n).padStart(2, '0'), sur = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const P = [...window.PROJETS].sort((a, b) => !!b.haut - !!a.haut), V = P.filter((p) => p.vedette?.length), NV = V.length, NQ = NV * 3, DEB = .35, PAS = .58;
const vuesDe = (p, liste, zoom) => [0, 1, 2].map((k) => { const [i, l, x, y] = liste[k % liste.length]; return { url: chemin(i === 'image' ? p.image : p.galerie[i].image), l, x, y, zoom, c: p.couleur }; });
const VUES_PC = V.flatMap((p) => vuesDe(p, p.vedette, p.zoom || 1)), VUES_TEL = V.flatMap((p) => vuesDe(p, p.tel || [['image', p.titre], ...p.vedette], 1)); let VUES = VUES_PC;
const lum = (h) => { const c = new T.Color(h); return .2126 * c.r + .7152 * c.g + .0722 * c.b; }, contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
P.forEach((p) => { p.e = contraste(p.couleur, p.encre) >= 4.5 ? p.encre : contraste(p.couleur, '#ffffff') > contraste(p.couleur, '#0b0b0c') ? '#ffffff' : '#0b0b0c'; });
const infos = (p) => sur(`${p.type} · ${p.annee}`), debut = (t) => (t.match(/.*?[.!?](?=\s[A-ZÀ-Ý«]|$)/gs) || [t]).slice(0, 2).join('');
$('#projets').style.height = (DEB + (NQ - 1) * PAS + 1.35) * 100 + 'vh';
$('#fiches').innerHTML = V.map((p) => `<article class="pj${p.titre.length > 18 ? ' long' : ''}" style="--c:${p.couleur};--e:${p.e}"><p class="kick">${sur(p.type)}<span class="an"> · ${p.annee}</span></p><h2>${sur(p.titre)}</h2><p>${sur(debut(p.description))}</p><button class="btn" type="button" data-ouvre="${P.indexOf(p)}">Voir le projet</button></article>`).join('');
$('#lignes').innerHTML = P.map((p, i) => `<li><button type="button" data-ouvre="${i}" style="--c:${p.couleur};--e:${p.e}"><small>${deux(i + 1)}</small><b>${sur(p.titre)}</b><small>${sur(p.type)}</small><small>${p.annee}</small></button></li>`).join('');
$('#apercu').innerHTML = P.map((p) => `<img data-src="${chemin(p.image)}" alt=""${p.haut ? '' : ' class="large"'}>`).join(''); $('#tot').textContent = deux(NV); $('#nl').textContent = P.length; $('#reste').textContent = P.length - NV; $('#nv').textContent = P.length;
{ const m = ['Affiches', 'Bannières', 'Édition', 'Identité', 'Motion', 'Print', 'Web']; $('#b1').textContent = (m.join(' · ') + ' · ').repeat(4); $('#b2').textContent = ([...m].reverse().join(' · ') + ' · ').repeat(4); }
$('#reseaux').innerHTML = (CONTACT.email ? `<a href="mailto:${sur(CONTACT.email)}">${sur(CONTACT.email)}</a>` : '') + (CONTACT.cv ? `<a href="${sur(CONTACT.cv)}" target="_blank" rel="noopener">Mon CV</a>` : '') + Object.entries(CONTACT).filter(([k, v]) => v && k !== 'email' && k !== 'cv').map(([k, v]) => `<a href="${sur(v)}" rel="noopener" target="_blank">${k[0].toUpperCase() + k.slice(1)}</a>`).join('');

/* ---------- 2. Scènes ---------- */
const cv = $('#scene'); let rendu;
try { rendu = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { window.__secours(); throw new Error('WebGL indisponible : page affichée sans 3D'); }
rendu.autoClear = false; rendu.toneMapping = T.NeutralToneMapping; rendu.toneMappingExposure = 1.1; rendu.shadowMap.enabled = !leger;
let W, H, AS, DPR = Math.min(devicePixelRatio, leger ? 1.5 : 1.75);
const VH = 10, cam = new T.PerspectiveCamera(24, 1, 4, 60); cam.position.z = VH / 2 / Math.tan(12 * Math.PI / 180);
const fond = new T.Scene(), prod = new T.Scene(), devant = new T.Scene(), flou = objectif(); let cible = null;
let prets; const pret = new Promise((r) => { prets = r; }), gest = new T.LoadingManager(() => imgs()); let imgs; const images = new Promise((r) => { imgs = r; }); gest.onError = (u) => console.warn('image absente', u);
const ch = new T.TextureLoader(gest), TX = {}, tex = (n) => TX[n] ||= (() => { const t = ch.load(`img/${n}.webp`); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return t; })(); U.uBruit.value = bruitFractal();
const carre = new T.PlaneGeometry(2, 2), calque = (sc, ordre, frag, u, vert) => { const m = new T.Mesh(carre, new T.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: vert || 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${GLSL}varying vec2 v;${frag}`, transparent: ordre > 0, depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = ordre; sc.add(m); return m; };
const souris = { x: 0, y: 0, tx: 0, ty: 0, px: -1, py: -1 }, uPar = { value: new T.Vector2() }, uDef = { value: 0 };
const BRUME = 'vec3 fc=(vec3(.60,.63,.68)*r.x+vec3(.93,.66,.66)*r.y+vec3(.90,.94,.93)*r.z)*(1.-uSombre*.75);';
calque(fond, 0, `uniform sampler2D t0,t1,t2;uniform vec2 uPar;uniform float uDef;
vec2 cadre(vec2 p){float a=uR.x/uR.y,b=1.7778;p=(p-.5)*(a>b?vec2(1.,b/a):vec2(a/b,1.))*.93+.5+uPar*.012;p.y+=uDef*.03;return p;}
void main(){vec4 r=regne(v);vec2 p=cadre(v);vec3 c=vec3(0.);if(r.x>.002)c+=texture2D(t0,p).rgb*r.x;if(r.y>.002)c+=texture2D(t1,p).rgb*r.y;if(r.z>.002)c+=texture2D(t2,p).rgb*r.z;
 c*=1.-uSombre;float g=bruit(v*vec2(1.1,.8)+vec2(uTemps*.008,uTemps*.002))*.6+bruit(v*vec2(2.3,1.7)-vec2(uTemps*.013,0.))*.4,f=smoothstep(.62,.05,v.y+(g-.5)*.5);${BRUME}
 c=mix(c,fc*(.55+.75*g),f*.55*(1.-uSombre*.45));c=mix(c,vec3(.88,.925,.915)*(1.-uSombre),r.z*smoothstep(.74,1.,v.y)*.62); /* ciel voilé sous le menu */
 c=teinter(c,v);c+=r.w*vec3(1.,.62,.36)*(.6+1.5*bruit(v*7.+uTemps*.05));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;gl_FragColor=vec4(c,1.);}`, { t0: { value: tex('fond-2') }, t1: { value: tex('fond-1') }, t2: { value: tex('fond-2') }, uPar, uDef });
const VS = 'varying vec2 v;uniform vec4 uP,uUV;uniform float uRo;uniform vec2 uR;void main(){v=uUV.xy+uv*uUV.zw;vec2 p=position.xy*uP.zw;float c=cos(uRo),s=sin(uRo);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);gl_Position=vec4(uP.xy+p*vec2(uR.y/uR.x,1.),0.,1.);}';
const FS = 'uniform sampler2D tI;uniform vec4 uT;uniform float uTh;void main(){vec2 q=gl_FragCoord.xy/uR;vec4 r=regne(q);vec4 c=texture2D(tI,v);float w=uTh<-.5?1.:dot(un3(uTh),r.xyz);c.rgb=teinter(c.rgb*uT.y,q);c.rgb+=r.w*vec3(1.,.5,.25)*.8;c.a*=w*uT.a;if(c.a<.004)discard;gl_FragColor=c;}';
const sprite = (sc, ordre, t, th, w, h, uv = [0, 0, 1, 1]) => { const u = { tI: { value: t }, uP: { value: new T.Vector4(0, 0, w, h) }, uUV: { value: new T.Vector4(...uv) }, uRo: { value: 0 }, uT: { value: new T.Vector4(0, 1, 0, 1) }, uTh: { value: th } }; return { m: calque(sc, ordre, FS, u, VS), u, w, h }; };
/* lettres de pierre : A D | E M s'écartent pour laisser passer la tête */
const lettres = LETTRES.map((l) => ({ ...sprite(fond, 1, tex('logo-pierre'), -1, 1, 1, [(l.x + 16) / 572, 0, (l.w + 8) / 572, 1]), cx: (l.x + l.w / 2 - 266) / 532, ww: (l.w + 8) / 532 }));
const mob = () => AS < .85, largeurLogo = () => (mob() ? .92 * AS : Math.min(.70 * AS, 1.30)), Y_INTRO = .13, yLogo = () => (mob() ? .60 : .16);
calque(fond, 3, `void main(){vec4 r=regne(v);float g=bruit(v*vec2(.9,1.)+vec2(-uTemps*.012,.3))*.65+bruit(v*vec2(2.6,2.)+vec2(uTemps*.02,.1))*.35,f=smoothstep(.55,.0,v.y+(g-.5)*.55);${BRUME}gl_FragColor=vec4(teinter(fc*(.7+.5*g),v),f*.5*(1.-uSombre*.6));}`, {});
/* brume devant le personnage : elle avale le bas du hoodie */
const voile = calque(devant, 3, `uniform float uV,uHt;void main(){vec4 r=regne(v);float g=bruit(v*vec2(1.2,1.)+vec2(uTemps*.016,.6))*.6+bruit(v*vec2(2.9,2.1)-vec2(uTemps*.024,.1))*.4,f=smoothstep(uHt,-.04,v.y+(g-.5)*.34);${BRUME}gl_FragColor=vec4(teinter(fc*(.62+.6*g),v),f*uV);}`, { uV: { value: .8 }, uHt: { value: .27 } });
const avant = [1, 2].map((t) => sprite(devant, 4, tex('avant-' + t), t, 1, 1));
const FLOT = [['fleur-1', 1, -.62, .60, .085, .6, 0, .12], ['rose-4', 1, -.30, .74, .10, .5, .4, .08], ['fleur-1', 1, .86, .30, .11, .8, 1, -.1], ['rose-4', 1, .60, .66, .085, .4, 2, .1], ['fleur-2', 1, -.84, -.42, .075, .9, 2, .14, 1], ['fleur-1', 1, .88, -.52, .10, 1, 0, -.12, 1],
  ['mousse-1', 2, -.74, .68, .10, .5, .2, .05], ['mousse-4', 2, .30, .80, .08, .35, 1, .1], ['mousse-1', 2, .90, .10, .11, .7, 2, -.06], ['mousse-4', 2, -.9, -.32, .10, .95, .5, .07, 1], ['mousse-4', 2, -.88, .70, .15, .8, 2.4, -.05], ['mousse-1', 2, .74, .66, .07, .3, 1.2, .12], ['mousse-1', 2, .72, -.40, .085, 1, 3, -.1, 1]].map(([n, t, x, y, s, p, a, v, dv]) => ({ dv, ...sprite(dv ? devant : fond, dv ? 5 : 2, tex(n), t, s, s), x, y, p, a, v, s }));
let gr = 9; const R = () => { gr = (gr * 16807) % 2147483647; return gr / 2147483647; };
const petales = Array.from({ length: leger ? 14 : 30 }, (_, i) => { const s = .008 + R() * .020; return { ...sprite(i % 3 ? devant : fond, i % 3 ? 6 : 2, tex('petale'), 1, s, s), x: R() * 2.6 - 1.3, y: R() * 2.6 - 1.3, p: .3 + s * 28, k: R() * 6, vx: .02 + R() * .05, vy: .03 + R() * .06, s }; });

/* personnage */
prod.environment = studio(rendu); let A = null; const etui = new T.Group(); prod.add(etui); etui.rotation.order = 'YXZ';
const essai = () => creerAvatar(rendu, '', leger), charge = essai().catch(() => new Promise((r) => setTimeout(r, 1500)).then(essai)).then((a) => { A = a; etui.add(a.g); a.colle.fill(0); PATCH = Object.fromEntries(a.stickers.map((s, i) => [s.nom, { ...s, i, v: 0, k: 0 }])); taille(); rendu.compile(prod, cam); }); let PATCH = null;
charge.then(() => images).then(() => prets()); charge.catch(() => { lenis?.destroy(); window.__secours(); });
/* quand le téléphone coupe puis relance la 3D (retour d'une autre appli), la lumière est à redessiner */
cv.addEventListener('webglcontextrestored', () => { prod.environment = studio(rendu); cible?.dispose(); cible = null; });

/* la nuée de la présentation, la carte des vedettes, puis la galerie dans l'œil */
const nuee = creerNuee(P.map((p, i) => ({ p, i })).filter((o) => o.p.haut).sort((a, b) => !!b.p.vedette - !!a.p.vedette).slice(0, leger ? 7 : 8), chemin); prod.add(nuee.g);
const pan = creerCarte(leger), gal = creerGalerie(P, chemin, cam.position.z), SZ = 1.4, KZ = (cam.position.z + SZ) / cam.position.z; pan.g.visible = false; prod.add(pan.g);

/* mondes : 0 accueil, 1 parcours, puis un par vedette, puis le clin d'œil et le contact. jour : décor clair, le texte passe en noir */
const VALLEE = () => ({ t: 2, cont: '#dcefc6', cle: '#fffaf0', jour: true });
const MONDES = [VALLEE(), { t: 1, cont: '#ff9fb8', cle: '#ffe6da' }, ...V.map((p) => { const c = new T.Color(p.couleur), h = {}; c.getHSL(h); const v = new T.Color().setHSL(h.h, Math.min(1, h.s * 1.05), borne(h.l, .30, h.s < .3 ? .33 : .46)); return { t: 2, c: v, cont: '#' + v.clone().lerp(new T.Color('#fff'), .25).getHexString(), cle: '#fff3e6' }; }), VALLEE(), VALLEE()];
const M_PLUS = NV + 2, M_FIN = NV + 3; MONDES.forEach((m) => { m.cont = new T.Color(m.cont); m.cle = new T.Color(m.cle); });

/* ---------- 3. Parcours ----------
   Chaque étape : section, avancée en hauteurs d'écran, puis ce qui change (le reste garde sa valeur).
   x,y : place à l'écran (-1..1)   h : taille (part d'écran par unité)   fx,fy,fz : le point du corps placé en x,y
   ry,rx : rotations   sui : part du regard suivie   lx,ly : regard imposé   sr : sourire   sc : sourcils
   mo : monde   so : assombrir   la,ec : lettres   ro,av,vo : rochers, premier plan, brume   fl : flou
   ca : la nuée de projets (0 rangée, 1 en orbite)   pa,vu : carte (0 cachée, 1 en place) et vue affichée   oe : 1 = la pupille est calée en x,y (pour plonger dedans) */
/* rythme : longueur de défilement de ces sections (plus petit = plus rapide). Les hauteurs vont avec dans style.css (.hero, .bonj, .parc) */
const RYTHME = { top: .6, bonjour: .55, parcours: .5 }, PUPILLE = .061; let pistes = {}, haut = {}; const SECTIONS = ['top', 'bonjour', 'parcours', 'projets', 'plus', 'galerie', 'contact'];
function parcours() {
  const m = mob(), d = (a, b) => (m ? b : a), c = (n) => (PATCH ? PATCH[n].c : [0, -2.6, .7]), ph = $('.phrase').getBoundingClientRect().top + scrollY;
  const patch = (n, h, x, y, ry) => { const p = c(n); return { fx: p[0], fy: p[1], fz: p[2], h, x, y, ry, rx: .02 }; }, tete = { fx: 0, fy: -.15, fz: 0 };
  /* taille à laquelle la pupille remplit l'écran ; place de l'œil pour que le visage soit centré en 0 */
  const hP = 1.08 * Math.hypot(W, H) / 2 / (PUPILLE * H), oeil = { fx: -.318, fy: 0, fz: .72 }, ox = (h) => -.636 * h / AS;
  const E = [
    ['top', 0, { x: 0, y: d(.12, -.02), h: d(.205, .135), ...tete, ry: 0, rx: 0, sui: 1, lx: 0, ly: 0, sr: .85, sc: 0, mo: 0, so: 0, la: 1, ec: 0, ro: 1, av: 1, vo: d(.7, 1), fl: 0, ca: 0, pa: 0, vu: 0, oe: 0 }],
    ['top', .55, { ec: .25, h: d(.23, .15) }], ['top', 1.1, { la: 0, ec: 1.1, av: 0, sr: .7 }],
    ['bonjour', -.05, { x: d(-.44, 0), y: d(-.02, -.36), h: d(.285, .17), ry: d(.14, 0), lx: d(.15, 0), sui: .6, sr: .95, sc: .5, so: 0, vo: .6 }], ['bonjour', .95, { h: d(.295, .175), sc: .2 }],
    ['bonjour', 1.55, { x: 0, y: d(-.24, -.38), h: d(.185, .118), ry: 0, lx: 0, sr: 1, sc: .7, ca: 1 }], ['bonjour', 2.75, { ca: 1, sr: .8, sc: .3 }],
    ['parcours', -.35, { ca: 0, x: d(.42, 0), y: .1, h: d(.27, .18), so: d(.40, .55), ro: 0, sr: .5, sc: 0, lx: 0, ly: .3, mo: 0, sui: .3 }],
    ['parcours', .25, { mo: 1, ...patch('bac', d(.80, .50), d(.36, .05), d(.02, .38), .42), fl: 1, vo: d(0, 1) }], ['parcours', .85, { ry: .20, h: d(.86, .54) }],
    ['parcours', 1.40, { ...patch('mmi', d(.72, .44), d(.38, 0), d(.0, .38), -.08) }], ['parcours', 2.0, { ry: .14, h: d(.77, .47) }],
    ['parcours', 2.55, { ...patch('paris', d(.80, .50), d(.36, 0), d(.0, .38), -.55) }], ['parcours', 3.02, { ry: -.30, h: d(.86, .54) }],
    ['parcours', 3.45, { fx: 0, fy: -2.85, fz: .7, h: d(.36, .27), x: d(.44, 0), y: d(-.10, .30), ry: .30, fl: .5, vo: d(.7, 1) }], ['parcours', 4.30, { ry: -.22 }],
    ['parcours', 4.80, { ...tete, x: d(.42, 0), y: d(.12, .40), h: d(.30, .245), ry: -.10, rx: 0, sr: 1, sc: 1, sui: .8, ly: 0, fl: 0, vo: d(.5, 1.35) }], ['parcours', 5.4, { ry: .05 }],
    ['phrase', -.1, { x: d(.54, 0), y: d(-.44, -.76), h: d(.27, .165), sr: .7, sc: 0, so: .25, ro: .8, vo: d(.8, .3) }], ['phrase', .6, { y: d(-.22, -.60), ry: -.25, sui: 1 }],
    ['projets', -.25, { mo: 1, pa: 0 }], ['projets', .2, { mo: 2, ...tete, x: d(.70, .60), y: d(-.72, -.67), h: d(.098, .082), ry: d(-.18, -.12), rx: 0, pa: 1, so: .36, ro: .5, vo: d(.22, .35), sui: .5, lx: -.1, ly: 0, sr: .8, sc: 0 }],
    ['projets', DEB, { vu: 0 }], ['projets', DEB + (NQ - 1) * PAS, { vu: NQ - 1, mo: NV + 1 }], ['plus', -.80, { mo: NV + 1, pa: 1 }], ...(m ? [['plus', -.66, { y: -1.2 }]] : []),
    ['plus', -.1, { pa: 0, mo: M_PLUS, oe: 1, ...oeil, h: d(.30, .17), x: d(.44, 0) + ox(d(.30, .17)), y: d(.02, -1.15), ry: d(-.12, 0), so: 0, ro: 1, vo: .6, sui: .55, lx: 0, sr: .9, sc: .3 }],
    ['plus', .06, { y: d(.02, -.40) }], ['plus', .95, { h: d(.31, .175) }], ['plus', 1.2, { sui: 0, sr: 1 }], ['plus', 2.35, { x: 0, y: 0, h: hP, ry: 0, vo: 0, ro: 0, sc: .1 }],
    ['galerie', 1, { mo: M_PLUS }], ['galerie', 1.01, { mo: M_FIN, la: 1, ec: d(.5, 0) }], ['galerie', 2.35, { h: hP, x: 0, y: 0, vo: 0, ro: 0 }],
    ['contact', -.05, { h: d(.30, .17), x: ox(d(.30, .17)), y: d(.0, .06), ro: 1, vo: .5, sr: .9, sc: .3, sui: .4 }],
    ['contact', .4, { oe: 0, ...tete, x: 0, y: d(-.02, -.02), h: d(.19, .125), la: 1, ec: d(.5, 0), av: 1, vo: d(.7, 1), sr: .8, sui: 1 }], ['contact', 1.1, { y: d(.08, .06), ec: 0, h: d(.205, .135), sr: 1, sc: .5 }],
  ];
  haut = { phrase: ph }; for (const id of SECTIONS) haut[id] = document.getElementById(id).getBoundingClientRect().top + scrollY;
  pistes = {}; const v0 = {}; for (const [id, f, v] of E) { Object.assign(v0, v); const y = haut[id] + f * (RYTHME[id] ?? 1) * H; for (const k in v0) (pistes[k] ||= []).push([y, v0[k]]); }
  for (const k in pistes) for (let i = 1; i < pistes[k].length; i++) if (pistes[k][i][0] < pistes[k][i - 1][0]) pistes[k][i][0] = pistes[k][i - 1][0] + .01;
}
const LIN = { vu: 1 }; let y = 0, vy = 0, der = 0;
const lire = (k) => { const p = pistes[k]; if (y <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (y < p[i][0]) { const a = p[i - 1], b = p[i], t = (y - a[0]) / (b[0] - a[0]); return k === 'h' ? Math.exp(mix(Math.log(a[1]), Math.log(b[1]), doux(t))) : mix(a[1], b[1], LIN[k] ? t : doux(t)); } return p[p.length - 1][1]; };
function taille() {
  W = document.documentElement.clientWidth; H = cv.clientHeight || innerHeight; AS = W / H; rendu.setPixelRatio(DPR); rendu.setSize(W, H, false); cam.aspect = AS; cam.updateProjectionMatrix(); U.uR.value.set(W * DPR, H * DPR); cible?.dispose(); cible = null; parcours(); gal.ranger(AS);
  // place de la carte : à droite sur grand écran, en haut et en hauteur sur téléphone ; la légende se cale dessous
  const m = mob(), px = H / 10, hu = $('#projets .colle').clientHeight || H, mg = parseFloat(getComputedStyle($('#projets')).paddingLeft), st = $('#projets').style;
  let l, h, cx, haut0; if (m) { l = W - mg * 2; h = Math.min(l * 1.3, hu * .56); haut0 = Math.max(70, hu * .085); cx = W / 2; } else { l = Math.min(.525 * W, .64 * hu * 1.5, W - mg * 3 - 320); h = l / 1.5; haut0 = (hu - h) * .42; cx = W - mg - l / 2; }
  VUES = l / h < 1.1 ? VUES_TEL : VUES_PC; leg.n = -1; PL = { x: (cx - W / 2) / px, y: (H / 2 - haut0 - h / 2) / px }; pan.taille(l / px * KZ, h / px * KZ);
  st.setProperty('--pg', cx - l / 2 + 'px'); st.setProperty('--pb', haut0 + h + 'px'); st.setProperty('--pl', l + 'px');
  voile.material.uniforms.uHt.value = mob() ? .46 : .27; const lw = Math.max(1, AS / 1.05); avant.forEach((a) => { a.w = lw; a.h = lw * .35; });
}

/* ---------- 4. Boucle ---------- */
let PL = { x: 0, y: 0 }, entree = 0, lettresVues = false, ouvert = false, couvert = false, survole = false, rayonP = 0, plein = false, clinT = 9, clinP = 0; const v3 = new T.Vector3(), rayon = new T.Raycaster(), v2 = new T.Vector2();
const jauge = $('.jauge i'), nav = $('.nav'), temps = $$('.bonj__t'), heroBas = $('.hero__bas'), couleurBarre = $('meta[name=theme-color]'), etapes = $$('#pas li'), parcC = $('#parcours .colle'), crans = $$('#crans li'), fiches = $$('.pj'), boiteF = $('#fiches'), num = $('#num'), barre = $('.proj__n i'), vueE = $('#vue'), leg = $('#leg'), pips = $$('.proj__p i'), plusT = $('#plus-t'), galT = $('#gal-t'), finT = $('#contact .colle'), etiq = $('#etiq'), eclat = $('#eclat'), b1 = $('#b1'), b2 = $('#b2'), ap = $('#apercu'), vues = [...ap.children];
const classe = (l, i) => l.forEach((e, k) => { e.classList.toggle('on', k === i); e.classList.toggle('suit', k > i); });
const palier = (p) => { const i = Math.floor(p), f = p - i; return i + pas(.28, .80, f); };
/* attitude du personnage devant chaque vedette */
const POSES = [{ sr: .85, sc: .3, rz: .05 }, { sr: .6, sc: .1, rz: -.07 }, { sr: .7, sc: -.7, rz: .04 }, { sr: 1, sc: .9, rz: -.05 }, { sr: 1, sc: .5, rz: .09 }];
const clin = () => { clinT = 0; };

function image(t, dt) {
  y = lenis ? lenis.animatedScroll : scrollY; vy = mix(vy, (y - der) / Math.max(dt, .001) / H, .15); der = y; if (!A) return;
  const a = 1 - Math.exp(-dt * 5), L = lire, jour0 = .06 + .94 * doux(borne(entree * 1.25)), so = 1 - (1 - L('so')) * jour0; souris.x += (souris.tx - souris.x) * a; souris.y += (souris.ty - souris.y) * a; U.uTemps.value = t; uPar.value.set(souris.x, souris.y); uDef.value = Math.sin(t * .1) * .1;
  // vue affichée par la carte ; entre deux projets (saut), le monde brûle et change de couleur
  const pa = L('pa'), q = palier(borne(L('vu'), 0, NQ - 1)), iv = Math.floor(q), fq = q - iv, ip = Math.min(NV - 1, Math.floor(iv / 3)), saut = iv % 3 === 2 && ip < NV - 1 ? fq : 0, tourne = Math.sin(Math.PI * fq) * pa;
  let mo = L('mo'); if (y > haut.projets + H * .2 && y < haut.plus - H * .95) mo = 2 + ip + saut; const i0 = Math.min(MONDES.length - 2, Math.floor(mo)), fm = mo - i0, ma = MONDES[i0], mb = MONDES[i0 + 1];
  U.uDe.value = ma.t; U.uVers.value = mb.t; U.uM.value = fm; ma.c ? U.uTA.value.set(ma.c.r, ma.c.g, ma.c.b, .92) : U.uTA.value.w = 0; mb.c ? U.uTB.value.set(mb.c.r, mb.c.g, mb.c.b, .92) : U.uTB.value.w = 0; if (ma.c) U.uTA.value.set(...ma.c.clone().convertLinearToSRGB().toArray(), .92); if (mb.c) U.uTB.value.set(...mb.c.clone().convertLinearToSRGB().toArray(), .92); U.uSombre.value = so;
  A.U.uCont.value.copy(ma.cont).lerp(mb.cont, fm); A.lumieres.contre.color.copy(A.U.uCont.value); A.lumieres.cle.color.copy(ma.cle).lerp(mb.cle, fm); const som = L('so'); A.lumieres.cle.intensity = 2.9 - som * .5; A.lumieres.contre.intensity = 2.0; A.U.uCont2.value = 1.15; prod.environmentIntensity = .95 - som * .25;

  // personnage
  // entre deux vedettes il plonge sous l'écran, puis ressort avec une autre attitude
  const hh0 = L('h'), k = hh0 * VH, x = L('x'), plonge = saut ? Math.min(pas(0, .42, saut), 1 - pas(.5, 1, saut)) : 0, yy = L('y') - (1 - entree) * 1.9 - plonge * 1.2, fl = L('fl'), po = POSES[(saut > .46 ? ip + 1 : ip) % POSES.length], oe = L('oe');
  etui.scale.setScalar(k); etui.rotation.set(L('rx'), L('ry'), 0); v3.set(L('fx'), L('fy'), L('fz')).multiplyScalar(k).applyEuler(etui.rotation); etui.position.set(x * VH / 2 * AS - v3.x, yy * VH / 2 - v3.y + Math.sin(t * .8) * .03 * (1 - oe), -v3.z); U.uFoyer.value.set(x * .5 + .5, yy * .5 + .5);
  // clin d'œil : en arrivant sur « Vous voulez en voir plus ? », puis de temps en temps
  const rq = (y - haut.plus) / H; clinT += dt; if (rq > -.05 && rq < 1) { clinP -= dt; if (clinP <= 0) { clinP = 4.6; clin(); } } else clinP = .35;
  const cl = window.__clin ?? pas(0, .09, clinT) * (1 - pas(.50, .72, clinT)); if (cl > .9 && !eclat.vu && !calme) { eclat.vu = true; etui.updateMatrixWorld(true); A.yeux[1].localToWorld(v3.set(.34, .16, .2)).project(cam); eclat.style.left = (v3.x * .5 + .5) * W + 'px'; eclat.style.top = (-v3.y * .5 + .5) * H + 'px'; eclat.style.setProperty('--t', Math.max(26, hh0 * H * .28) + 'px'); eclat.classList.remove('vu'); eclat.getBoundingClientRect(); eclat.classList.add('vu'); } else if (cl < .1) eclat.vu = false;
  const s = L('sui'), cx = borne(souris.x - x * .9, -1, 1), cy = borne(souris.y + yy * .8, -1, 1), m = mob(), suit = s * (1 - tourne * .8);
  A.maj(t, dt, { regard: { x: borne((fin && souris.px >= 0 ? cx : Math.sin(t * .45) * .35) * suit + L('lx') + tourne * (m ? 0 : -.6), -1, 1), y: borne((fin && souris.px >= 0 ? cy : Math.sin(t * .31) * .15) * suit + L('ly') - tourne * (m ? .9 : .7), -1, 1) }, tete: 1, sourire: borne(mix(L('sr'), po.sr, pa) + (survole ? .3 : 0) + cl * .3), sourcil: mix(L('sc'), po.sc, pa) + (survole ? .4 : 0), rz: po.rz * pa - cl * .09, clin: cl, fixe: oe > .5 && rq > 1, lacet: etui.rotation.y, vy: borne(vy * .25, -1.2, 1.2) * (1 - oe) });
  // la pupille reste calée sur son point : c'est par elle qu'on entre dans la galerie
  if (oe > .001) { etui.updateMatrixWorld(true); A.yeux[0].localToWorld(v3.set(0, 0, A.man.ro)); etui.position.x += (x * VH / 2 * AS - v3.x) * oe; etui.position.y += (yy * VH / 2 - v3.y) * oe; etui.position.z -= v3.z * oe; }
  const diag = Math.hypot(W, H) / 2; rayonP = oe > .5 ? PUPILLE * hh0 * H : 0; plein = rayonP > diag * 1.03 && Math.abs(x) < .01; A.lumieres.cle.shadow.autoUpdate = hh0 < 1.2;
  // les patchs se collent un à un le long du parcours
  const rp = (y - haut.parcours) / H / RYTHME.parcours, n = Math.floor((rp + .45) / 1.15); for (const nom in PATCH) { const p = PATCH[nom], but = n >= ORDRE[nom] && rp > ORDRE[nom] * 1.15 + (DELAI[nom] || 0) ? 1 : 0; const h = Math.min(dt, .04); p.v += ((but - p.k) * 90 - p.v * (but ? 9 : 16)) * h; p.k = Math.max(0, p.k + p.v * h); A.colle[p.i] = p.k < .01 ? 0 : p.k; }

  // la nuée : elle sort du hoodie, tourne autour de la tête, puis y retourne
  const ca = L('ca'), rb = (y - haut.bonjour) / H / RYTHME.bonjour; if (entree > .9) nuee.charger(); nuee.maj(t, dt, ca, v3.set(x * VH / 2 * AS, yy * VH / 2 + hh0 * VH * (m ? .1 : .25), 0), m ? AS * 5 * .80 : Math.min(AS * 5 * .72, 6.9), 2.6, m ? 2.1 : 1.35, m ? 1.75 : 2.75, rb * .9);

  // carte : elle arrive d'en bas, suit un peu la souris, et repart vers le haut
  pan.g.visible = pa > .002; if (y > haut.phrase - H && pan.vues !== VUES) { pan.vues = VUES; (async () => { for (const vue of VUES) await pan.prendre(vue).fini; })(); }
  if (pan.g.visible) { const e = 1 - pa; pan.maj(VUES, q, 3, (y > haut.plus - H * 1.5 ? 1 : -1) * e * e * (3 - 2 * e)); pan.C.uV.value = mix(pan.C.uV.value, borne(vy * .16, -.55, .55), a); pan.C.uS.value = mix(pan.C.uS.value, survole ? 1 : 0, a); pan.g.position.set(PL.x * KZ, PL.y * KZ + Math.sin(t * .6) * .03, -SZ); pan.g.rotation.set(-souris.y * .03, (m ? 0 : -.05) + souris.x * (m ? .02 : .05) + Math.sin(t * .4) * .008, 0); }
  // galerie : visible par la pupille, puis plein écran
  if (y > haut.plus - H * 5) gal.charger();
  const dedansOeil = rayonP > 14; if (dedansOeil) { gal.maj(t, dt, (y - haut.galerie) / H * 5.5); const G = gal.C; G.uPC.value.set((x * .5 + .5) * W * DPR, (yy * .5 + .5) * H * DPR); G.uPR.value = rayonP * DPR; G.uPA.value = pas(18, 80, rayonP); G.uE.value = mix(.68, 1, doux(borne(rayonP / diag * 1.1))); if (!prise.on) { gal.x += prise.vx * dt; gal.y += prise.vy * dt; const fr = Math.exp(-dt * 3.2); prise.vx *= fr; prise.vy *= fr; } }

  // lettres
  const la = L('la'), ec = L('ec'), enBas = y > haut.contact - H, lw = largeurLogo(), ecart = m ? 0 : .235 * doux(borne(entree * 1.5 - .1)), Y = mix(Y_INTRO, yLogo(), doux(borne(entree * 1.5 - .1)));
  lettres.forEach((l, i) => { const g = 1 + ec * (1 + Math.abs(l.cx) * .6), px = l.cx * lw * g + Math.sign(l.cx) * ecart, hh = lw * 141 / 532; l.u.uP.value.set(px / AS * 2 + souris.x * .012, Y + (enBas ? 0 : ec * .12) - souris.y * .012 + Math.sin(t * .7 + i) * .004, l.ww * lw * (1 + ec * .12), hh * (1 + ec * .12)); l.u.uRo.value = l.cx * ec * -.12; l.u.uT.value.set(0, .80, 0, (lettresVues ? 1 : 0) * borne(la) * (1 - borne((ec - .55) * 1.8))); });
  // rochers, pétales, premier plan
  const ro = L('ro'), av = L('av'), arrive = 1 - (1 - entree) ** 3, dy = Math.sin(y / H * .9) * .10 + (y < haut.bonjour ? y / H * .22 : 0);
  for (const f of FLOT) { const e2 = (1 - arrive) * 1.4; f.u.uP.value.set((m && f.u.uTh.value > 1 ? (f.x < 0 ? Math.min(-1.1, f.x) : Math.max(.93, f.x)) : f.x) * (1 + e2) + souris.x * f.p * .06, f.y * (1 + e2) + dy * f.p - souris.y * f.p * .08 + Math.sin(t * .5 + f.x * 9) * .018 * f.p, f.s, f.s); f.u.uRo.value = f.a + t * f.v * .6; f.u.uT.value.w = ro * arrive * (f.dv ? (1 - pa) * (1 - ca) : f.y > .6 ? 1 - ca : 1); }
  for (const p of petales) { p.y -= (p.vy - vy * .10 * p.p) * dt; p.x += (p.vx + Math.sin(t + p.k) * .03) * dt; if (p.y < -1.3) p.y += 2.6; if (p.y > 1.3) p.y -= 2.6; if (p.x > 1.3) p.x -= 2.6; p.u.uP.value.set(p.x + souris.x * p.p * .05, p.y, p.s, p.s * (.35 + .65 * Math.abs(Math.cos(t * .9 + p.k)))); p.u.uRo.value = p.k + t * .7; }
  avant.forEach((q) => { q.u.uP.value.set(souris.x * .03, -1 + q.h * .92 - (1 - av) * .9 - (1 - arrive) * .7 - souris.y * .03, q.w * 1.05, q.h * 1.05); q.u.uT.value.w = borne(av * 1.5); }); voile.material.uniforms.uV.value = L('vo') * arrive;

  interfaceDom(t, dt, q, pa, mo);
  if (window.__saute) return;
  rendu.setRenderTarget(null); rendu.clear(); if (plein) { rendu.render(gal.sc, cam); return; } rendu.render(fond, cam); rendu.clearDepth();
  if (fl > .02 && !leger) {
    cible ||= new T.WebGLRenderTarget(W * DPR, H * DPR, { samples: 4, type: T.HalfFloatType, depthTexture: new T.DepthTexture(W * DPR, H * DPR) });
    rendu.setRenderTarget(cible); rendu.setClearColor(0, 0); rendu.clear(); rendu.render(prod, cam); rendu.setRenderTarget(null); flou.u.tC.value = cible.texture; flou.u.tD.value = cible.depthTexture; flou.u.uF.value = .030 * fl; flou.u.uPl.value.set(cam.near, cam.far, cam.position.z); rendu.render(flou.s, cam);
  } else rendu.render(prod, cam);
  rendu.render(devant, cam); if (dedansOeil) rendu.render(gal.sc, cam);
}
const ORDRE = { bac: 0, mmi: 1, paris: 2, ballon: 3, damier: 3, manette: 3, vinyle: 3, coccinelle: 3, fleches: 3, curseur: 3, macaron: 4, coeur: 4 }, DELAI = { bac: .12, mmi: .12, paris: .12, ballon: -.02, damier: .06, manette: .14, vinyle: .22, coccinelle: .30, fleches: .38, curseur: .46, macaron: -.1, coeur: .1 };

function interfaceDom(t, dt, q, pa, mo) {
  const max = document.documentElement.scrollHeight - innerHeight; jauge.style.transform = `translateY(${borne(y / max) * 63}px)`; const clair = !!MONDES[Math.round(mo)]?.jour && rayonP < H * .3 && entree > .35; if (clair !== nav.clair) { nav.clair = clair; couleurBarre.content = clair ? '#dfe6e5' : '#000000'; document.body.classList.toggle('jour', clair); }
  // le texte d'accueil s'efface dès qu'on défile ; présentation : deux temps
  heroBas.style.opacity = 1 - pas(.06, .34, y / H);
  const rb = (y - haut.bonjour) / H / RYTHME.bonjour, nb = rb < -.45 || rb > 3.1 ? -1 : rb < 1.18 ? 0 : rb > 1.42 ? 1 : 2; if (nb !== temps.n) { temps.n = nb; temps.forEach((e, i) => e.classList.toggle('vu', i === nb)); }
  // parcours
  const rp = (y - haut.parcours) / H / RYTHME.parcours; if (rp > -1.2 && rp < 6.6) { const n = rp > -.1 && rp < 5.75 ? Math.min(4, Math.floor((rp + .25) / 1.15)) : -1; if (n !== etapes.n) { classe(etapes, n); etapes.n = n; parcC.classList.toggle('actif', n >= 0); parcC.classList.toggle('dernier', n === 4); } crans.forEach((c, i) => c.style.setProperty('--k', borne((rp + .25 - i * 1.15) / 1.15))); }
  // bandes
  const bh = (y - haut.phrase) / H; if (bh > -1.2 && bh < 1.8) { const w = b1.scrollWidth / 4; b1.style.transform = `translateX(${-((t * 60 + y * .5) % w)}px)`; b2.style.transform = `translateX(${((t * 60 + y * .5) % (b2.scrollWidth / 4)) - b2.scrollWidth / 4}px)`; }
  // vedettes : le texte, la légende de la vue et la progression
  const r = Math.round(q), vuP = pa > .75 && y < haut.plus - H * .5 ? Math.floor(r / 3) : -1; if (vuP !== fiches.n) { classe(fiches, vuP); fiches.n = vuP; if (vuP >= 0) num.textContent = deux(vuP + 1); } barre.style.setProperty('--k', (q + 1) / NQ);
  // sur téléphone, la carte suivante passe sur le texte : il s'efface pendant le changement de projet
  const fq = q - Math.floor(q), ch = mob() && Math.floor(q) % 3 === 2 && fq > 0 && fq < 1 ? Math.max(1 - pas(0, .18, fq), pas(.90, 1, fq)) : mob() ? 1 - pas(-1.07, -.99, (y - haut.plus) / H) : 1; boiteF.style.opacity = ch; boiteF.style.visibility = ch < .02 ? 'hidden' : '';
  if (leg.n !== r) { leg.n = r; leg.textContent = VUES[r]?.l || ''; pips.forEach((e, i) => e.classList.toggle('on', i === r % 3)); } vueE.style.opacity = barre.parentNode.style.opacity = borne(pa * 4 - 3) * ch; leg.style.opacity = borne(1 - Math.sin(Math.PI * (q - Math.floor(q))) * 1.6);
  const sn = fin && nb === 1 && !couvert ? surNuee(souris.px, souris.py) : -1; nuee.survol = sn; const sv = sn >= 0 || (fin && vuP >= 0 && !couvert && surCarte(souris.px, souris.py)); if (sv !== survole) { survole = sv; document.body.classList.toggle('main', sv); }
  // « Vous voulez en voir plus ? » s'efface quand on plonge ; le texte de la galerie n'apparaît qu'une fois dedans
  const o1 = 1 - pas(.95, 1.25, (y - haut.plus) / H), rg = (y - haut.galerie) / H, o2 = plein ? borne((2.3 - rg) * 5) : 0; plusT.style.opacity = o1; plusT.style.visibility = o1 < .02 ? 'hidden' : ''; galT.classList.toggle('on', o2 > .5); finT.style.opacity = pas(-.22, .05, (y - haut.contact) / H);
  const sg = fin && plein && !couvert && !prise.on && libre(souris.px, souris.py) ? viserGal(souris.px, souris.py) : -1; if (sg !== gal.survol) { gal.survol = sg; if (sg >= 0) { const p = P[sg]; etiq.innerHTML = `<b>${sur(p.titre)}</b> ${sur(p.type)}`; } } etiq.classList.toggle('vu', sg >= 0); if (sg >= 0) etiq.style.transform = `translate(${Math.min(souris.px + 18, W - etiq.offsetWidth - 12)}px,${souris.py + 22}px)`;
  document.body.classList.toggle('prise', plein && fin && !couvert); document.body.classList.toggle('tenu', prise.on);
}
/* sous le texte et les boutons de la galerie, les affiches ne réagissent pas */
const libre = (px, py) => px >= 0 && !document.querySelector('.nav:hover') && ![...galT.children].some((e) => { const r = e.getBoundingClientRect(); return px > r.left - 16 && px < r.right + 16 && py > r.top - 16; }), viserGal = (px, py) => gal.viser((px / W - .5) * 10 * AS, (.5 - py / H) * 10);
const viser = (px, py) => { v2.set(px / W * 2 - 1, -(py / H) * 2 + 1); rayon.setFromCamera(v2, cam); };
const surCarte = (px, py) => { if (px < 0) return false; viser(px, py); pan.g.updateMatrixWorld(true); return rayon.intersectObject(pan.cible).length > 0; };
const surNuee = (px, py) => { if (px < 0 || !nuee.g.visible) return -1; viser(px, py); nuee.g.updateMatrixWorld(true); const l = rayon.intersectObjects(nuee.g.children); return l.length ? nuee.M.find((o) => o.m === l[0].object).i : -1; };

/* ---------- 5. Interactions ---------- */
let lenis = null; if (!calme && window.Lenis) lenis = new window.Lenis({ lerp: .09, wheelMultiplier: .9 });
const aller = (v, o = {}) => (lenis ? lenis.scrollTo(v, { duration: 1.8, ...o }) : scrollTo({ top: v }));
const CIBLE = { bonjour: .4, parcours: .35, projets: DEB, galerie: .3, contact: 1.3 };
/* trajet long : un fondu au noir plutôt que tout le site en accéléré */
const noir = $('#noir'), sauter = (v) => { if (calme) return aller(v); noir.classList.add('vu'); setTimeout(() => { lenis ? lenis.scrollTo(v, { immediate: true, force: true }) : scrollTo(0, v); setTimeout(() => noir.classList.remove('vu'), 120); }, 380); };
document.addEventListener('click', (e) => {
  if (document.documentElement.classList.contains('simple')) return;
  const b = e.target.closest('[data-ouvre]'); if (b) return ouvrirFiche(+b.dataset.ouvre, e);
  const a = e.target.closest('a[href^="#"]'); if (a) { const id = a.getAttribute('href').slice(1); if (haut[id] === undefined) return; e.preventDefault(); const v = haut[id] + (CIBLE[id] || 0) * H; if (a.closest('#menu')) cacher(menu, () => sauter(v)); else if (a.id === 'encore') { clin(); aller(v, { duration: 3.8, easing: (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) }); } else if (Math.abs(v - y) > H * 4) sauter(v); else aller(v, { duration: 2 }); return; }
  if (e.target !== cv) return; if (temps.n === 1) { const i = surNuee(e.clientX, e.clientY); if (i >= 0) ouvrirFiche(i, e); } else if (fiches.n >= 0 && surCarte(e.clientX, e.clientY)) ouvrirFiche(P.indexOf(V[fiches.n]), e); else if (plein && prise.d < 7 && libre(e.clientX, e.clientY)) { const i = viserGal(e.clientX, e.clientY); if (i >= 0) ouvrirFiche(i, e); }
});
$('#encore').addEventListener('pointerenter', () => { if (clinT > .9) { clin(); clinP = 4.6; } });
/* le mur de la galerie s'attrape et se lance */
const prise = { on: false, x: 0, y: 0, vx: 0, vy: 0, d: 0, t: 0 };
cv.addEventListener('pointerdown', (e) => { prise.d = 0; if (!plein || e.button) return; Object.assign(prise, { on: true, x: e.clientX, y: e.clientY, vx: 0, vy: 0, t: e.timeStamp }); cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => { if (!prise.on) return; const dx = (e.clientX - prise.x) / H * 10, dy = -(e.clientY - prise.y) / H * 10, dt = Math.max(8, e.timeStamp - prise.t) / 1000; prise.d += Math.abs(e.clientX - prise.x) + Math.abs(e.clientY - prise.y); gal.x += dx; gal.y += dy; prise.vx = mix(prise.vx, dx / dt, .4); prise.vy = mix(prise.vy, dy / dt, .4); prise.x = e.clientX; prise.y = e.clientY; prise.t = e.timeStamp; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, (e) => { if (e.timeStamp - prise.t > 90) prise.vx = prise.vy = 0; prise.on = false; });
let yN = 0; addEventListener('scroll', () => { const n = scrollY; if (Math.abs(n - yN) > 6) { nav.classList.toggle('cache', n > yN && n > H * .3); yN = n; } }, { passive: true }); nav.addEventListener('focusin', () => nav.classList.remove('cache'));
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; souris.px = e.clientX; souris.py = e.clientY; if (!calme) { souris.tx = e.clientX / W * 2 - 1; souris.ty = e.clientY / H * 2 - 1; } }, { passive: true });

/* la liste complète, avec un aperçu qui suit la souris */
const pos = { x: 0, y: 0 }, index = $('#index');
if (fin) { $('#lignes').addEventListener('pointerover', (e) => { const b = e.target.closest('button'); if (!b) return; ap.classList.add('vu'); ap.classList.toggle('large', !P[b.dataset.ouvre].haut); vues.forEach((v, i) => v.classList.toggle('on', i === +b.dataset.ouvre)); }); $('#lignes').addEventListener('pointerleave', () => ap.classList.remove('vu')); }
/* fenêtres : la liste et les fiches s'ouvrent en rond depuis le clic */
/* le geste ou le bouton « retour » du téléphone ferme la fenêtre du dessus au lieu de quitter le site */
const pile = []; let muet = 0; const menu = $('#menu');
addEventListener('popstate', () => { if (muet) { muet--; return; } const d = pile.at(-1); if (d === fiche) fermer(true); else if (d) cacher(d, null, true); });
const montrer = (d, e) => { d.style.setProperty('--x', (e?.clientX || W / 2) + 'px'); d.style.setProperty('--y', (e?.clientY || H / 2) + 'px'); d.setAttribute('data-lenis-prevent', ''); d.classList.remove('ferme'); lenis?.stop(); d.showModal(); d.scrollTop = 0; try { history.pushState({ fenetre: d.id }, ''); pile.push(d); } catch { /* page sans historique */ } setTimeout(() => { couvert = !!$('dialog[open]:not(.ferme)'); }, 900); };
const cacher = (d, apres, retour) => { if (!d.open || d.classList.contains('ferme')) return; d.classList.add('ferme'); const i = pile.lastIndexOf(d); if (i >= 0) { pile.splice(i, 1); if (!retour) { muet++; history.back(); } } if (!$('dialog[open]:not(.ferme)')) couvert = false; setTimeout(() => { d.close(); d.classList.remove('ferme'); apres?.(); if (!$('dialog[open]')) lenis?.start(); }, calme ? 20 : 480); };
$('#liste-b').addEventListener('click', (e) => { if (!vues.ok) { vues.ok = true; vues.forEach((v) => { v.src = v.dataset.src; }); } montrer(index, e); });
for (const d of [index, menu]) { d.addEventListener('click', (e) => { if (e.target.closest('.fiche__x')) cacher(d); }); d.addEventListener('cancel', (e) => { e.preventDefault(); cacher(d); }); }
$('.nav__m').addEventListener('click', (e) => montrer(menu, e));

/* fiche d'un projet */
const fiche = $('#fiche'), dedans = $('.fiche__in');
function ouvrirFiche(i, e) {
  const p = P[i], n = (i + 1) % P.length, s = P[n], g = p.galerie || [{ image: p.image, legende: '' }]; const deja = fiche.open;
  fiche.style.setProperty('--c', p.couleur); fiche.style.setProperty('--e', p.e);
  dedans.innerHTML = `<button class="fiche__x" type="button" aria-label="Fermer le projet">✕</button><div class="fiche__h${p.titre.length > 18 ? ' long' : ''}"><div><p class="kick">${infos(p)}</p><h2 id="fiche-t">${sur(p.titre)}</h2></div><p>${sur(p.description)}</p></div><div class="fiche__g">${g.map((m) => `<figure${m.demi ? ' class="demi"' : ''}>${m.video ? `<video src="${chemin(m.video)}" poster="${chemin(m.image)}" controls loop muted playsinline preload="metadata"${calme ? '' : ' autoplay'} aria-label="${sur(m.legende)}"></video>` : `<img src="${chemin(m.image)}" alt="${sur(m.legende || p.titre)}" loading="lazy">`}${m.legende ? `<figcaption>${sur(m.legende)}</figcaption>` : ''}</figure>`).join('')}</div><button class="fiche__s" type="button" data-ouvre="${n}"><small>Projet suivant</small>${sur(s.titre)} →</button>`;
  if (!deja) montrer(fiche, e); else { fiche.style.animation = 'none'; fiche.offsetWidth; fiche.style.animation = ''; fiche.scrollTop = 0; } ap.classList.remove('vu');
}
const fermer = (retour) => cacher(fiche, () => dedans.replaceChildren(), retour);
fiche.addEventListener('click', (e) => { if (e.target.closest('.fiche__x')) fermer(); }); fiche.addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });

let tT; const dire = (t) => { const e = $('#toast'); e.textContent = t; e.classList.add('vu'); clearTimeout(tT); tT = setTimeout(() => e.classList.remove('vu'), 3600); };
$('#ecrire').addEventListener('click', () => { clin(); if (PATCH) for (const n in PATCH) PATCH[n].v = 5; if (CONTACT.email) { navigator.clipboard?.writeText(CONTACT.email).then(() => dire('Adresse copiée, à très vite !'), () => {}); location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent('Proposition de stage')}`; } else dire('Mon adresse arrive ici très bientôt.'); });
const son = $('.son'); son.addEventListener('click', () => { const on = son.getAttribute('aria-pressed') !== 'true'; son.setAttribute('aria-pressed', on); vent(on); sonM.textContent = on ? "Couper le son d'ambiance" : "Mettre le son d'ambiance"; }); const sonM = $('.menu__s'); sonM.addEventListener('click', () => son.click()); document.addEventListener('visibilitychange', () => { if (son.getAttribute('aria-pressed') === 'true') vent(!document.hidden); });

const vus = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting && ouvert) e.target.classList.add('vu'); else if (!e.isIntersecting && e.boundingClientRect.top > 0) e.target.classList.remove('vu'); }), { rootMargin: '0px 0px -7% 0px' });
const ouvrir = () => { ouvert = true; $$('.rv,.fd').forEach((e) => { if (!e.closest('.bonj')) vus.observe(e); }); nav.classList.remove('attente'); document.body.classList.remove('fige'); lenis?.start(); };
/* téléphone tourné, fenêtre redimensionnée : on reste au même endroit du site (la barre d'adresse qui bouge ne compte pas) */
const large = () => document.documentElement.clientWidth, repere = () => { const id = SECTIONS.reduce((a, s) => (y >= haut[s] - 1 ? s : a), 'top'); return [id, (y - haut[id]) / H]; };
const caler = ([id, f]) => { taille(); if (!ouvert) return; lenis?.resize(); const v = haut[id] + f * H; lenis ? lenis.scrollTo(v, { immediate: true, force: true }) : scrollTo(0, v); };
taille(); let largeur = large(), ou = null, tR; addEventListener('resize', () => { if (!fin && large() === largeur) return; largeur = large(); ou ||= repere(); caler(ou); clearTimeout(tR); tR = setTimeout(() => { caler(ou); ou = null; }, 260); }); document.fonts?.ready.then(parcours); addEventListener('load', parcours);
const h0 = performance.now(); let av0 = h0, lent = 0, nImg = 0;
const boucle = (n) => { requestAnimationFrame(boucle); if (window.__pause) return; const dt = Math.min(.06, (n - av0) / 1000); av0 = n; lenis?.raf(n);
  if (ap.classList.contains('vu')) { pos.x += (souris.px - pos.x) * .14; pos.y += (souris.py - pos.y) * .14; ap.style.transform = `translate(${pos.x}px,${pos.y}px) rotate(${borne((souris.px - pos.x) * .06, -12, 12)}deg)`; }
  if (couvert) return; image((n - h0) / 1000, dt);
  if (++nImg > 90 && DPR > 1 && !document.hidden) { lent = mix(lent, dt, .05); if (lent > .028) { DPR = Math.max(1, DPR - .3); lent = 0; nImg = 0; taille(); } } };
requestAnimationFrame(boucle);

const entrer = (d = 2.1) => window.gsap.to({ v: 0 }, { v: 1, duration: d, ease: 'expo.out', onUpdate() { entree = this.targets()[0].v; } });
if (calme || location.hash || new URLSearchParams(location.search).has('direct')) {
  $('#intro').remove(); lettresVues = true; entree = 1; ouvrir(); const h = location.hash.slice(1); const la = () => haut[h] !== undefined && scrollTo(0, haut[h] + (CIBLE[h] || 0) * H); la(); if (h) addEventListener('load', () => setTimeout(la, 60), { once: true });
} else {
  scrollTo(0, 0); document.body.classList.add('fige'); nav.classList.add('attente'); lenis?.stop();
  const cibleI = () => ({ w: largeurLogo() * H * 572 / 532, x: W / 2, y: H / 2 * (1 - Y_INTRO) }), secours = new Promise((r) => setTimeout(r, 12000));
  const tli = jouerIntro({ cible: cibleI, pret: Promise.race([pret, secours]), fin: () => { lettresVues = true; ouvrir(); if (!entree) entrer(); } }); tli.add(() => { lettresVues = true; entrer(); }, '-=.05'); if (window.__passer) $('.intro__skip').click();
}
window.__demarre = true;
/* Crochets pour les contrôles automatiques */
window.__adem = { pret, haut: () => haut, H: () => H, gal, pose: (yy, t = 3) => { window.__pause = true; if (lenis) lenis.scrollTo(yy, { immediate: true, force: true }); else scrollTo(0, yy); entree = 1; for (let i = 0; i < 24; i++) { window.__saute = i < 23; image(t + i * .05, .05); } } };
