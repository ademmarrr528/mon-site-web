/* =========================================================
   Le chef d'orchestre du portfolio
   1. contenus   2. scènes   3. parcours (où est le personnage à chaque endroit de la page)
   4. boucle de rendu   5. interactions
   ========================================================= */
import * as T from 'three';
import { LETTRES } from './logo.js';
import { U, GLSL, bruitFractal, objectif } from './decor.js';
import { creerAvatar, studio } from './avatar.js';
import { jouerIntro } from './intro.js';
import { vent } from './vent.js';
import { CONTACT } from './reglages.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, fin = matchMedia('(pointer:fine)').matches, leger = !fin || Math.min(innerWidth, innerHeight) < 600;
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, doux = (t) => t * t * (3 - 2 * t), pas = (a, b, v) => doux(borne((v - a) / (b - a)));
const RACINE = document.documentElement.dataset.racine ?? '../', chemin = (p) => RACINE + p;
history.scrollRestoration = 'manual';

/* ---------- 1. Contenus tirés de js/projets.js ----------
   P : tous les projets, les vrais d'abord   V : les vrais (en orbite)   les fictifs vont sur le mur */
const P = [...window.PROJETS].sort((a, b) => !!b.reel - !!a.reel), V = P.filter((p) => p.reel), NP = V.length, NF = P.length - NP, PAS = .73, deux = (n) => String(n).padStart(2, '0'), sur = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lum = (h) => { const c = new T.Color(h); return .2126 * c.r + .7152 * c.g + .0722 * c.b; }, contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
P.forEach((p) => { p.e = contraste(p.couleur, p.encre) >= 4.5 ? p.encre : contraste(p.couleur, '#ffffff') > contraste(p.couleur, '#0b0b0c') ? '#ffffff' : '#0b0b0c'; });
const infos = (p) => sur([p.reel ? (p.client === p.titre ? '' : p.client) : 'Projet fictif', p.type, p.annee].filter(Boolean).join(' · ')), debut = (t) => (t.match(/^.*?[.!?](?=\s[A-ZÀ-Ý«]|$)/s) || [t])[0];
$('#projets').style.height = (1.8 + (NP - 1) * PAS) * 100 + 'vh';
$('#fiches').innerHTML = V.map((p, i) => `<article class="pj${p.titre.length > 18 ? ' long' : ''}" style="--c:${p.couleur};--e:${p.e}"><p class="kick">${infos(p)}</p><h2>${sur(p.titre)}</h2><p>${sur(debut(p.description))}</p><button class="btn" type="button" data-ouvre="${i}">Voir le projet</button></article>`).join('');
const groupe = (t, n, s) => `<li class="groupe"><h3>${t} <sup>${n}</sup></h3><p>${s}</p></li>`;
$('#lignes').innerHTML = P.map((p, i) => (i === 0 && NP ? groupe('Mes projets', NP, 'Clients, stage, école et projets personnels.') : i === NP ? groupe('Projets fictifs', NF, "Clients inventés, pour m'entraîner.") : '') + `<li><button type="button" data-ouvre="${i}" style="--c:${p.couleur};--e:${p.e}"><small>${deux(i + 1)}</small><b>${sur(p.titre)}</b><small>${sur(p.reel ? p.client : 'Projet fictif')}</small><small>${sur(p.type)}</small><small>${p.annee}</small></button></li>`).join('');
$('#apercu').innerHTML = P.map((p) => `<img data-src="${chemin(p.image)}" alt=""${p.reel ? '' : ' class="large"'}>`).join(''); $('#tot').textContent = deux(NP); $('#nl').textContent = P.length;
/* le mur : trois rangées qui défilent, chacune répétée trois fois pour boucler sans trou */
$('#nf').textContent = NF; if (!NF) $('#mur').hidden = true;
$('#rangs').innerHTML = [0, 1, 2].map((r) => `<div class="rang">${P.map((p, i) => (p.reel || i % 3 !== r ? '' : `<button type="button" tabindex="-1" data-ouvre="${i}"><img data-src="${chemin(p.image)}" alt="" width="1200" height="800" decoding="async"><span>${sur(p.titre)}</span></button>`)).join('').repeat(3)}</div>`).join('');
$('#mots').innerHTML = $('#mots').textContent.trim().split(' ').map((m) => `<span${/transformer|idée|image/.test(m) ? ' class="v"' : ''}>${m}</span>`).join(' ');
{ const m = ['Affiches', 'Bannières', 'Édition', 'Identité', 'Motion', 'Print', 'Web']; $('#b1').textContent = (m.join(' · ') + ' · ').repeat(4); $('#b2').textContent = ([...m].reverse().join(' · ') + ' · ').repeat(4); }
{ let d = ''; for (let i = 0; i <= 192; i++) { const a = i / 192 * Math.PI * 2, r = 45 + 5 * Math.abs(Math.cos(a * 8)) ** .6; d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); } $('#macaron').setAttribute('d', d + 'Z'); }
$('#reseaux').innerHTML = Object.entries(CONTACT).filter(([k, v]) => v && k !== 'email').map(([k, v]) => `<a href="${sur(v)}" rel="noopener" target="_blank">${k[0].toUpperCase() + k.slice(1)}</a>`).join('');

/* ---------- 2. Scènes ---------- */
const cv = $('#scene'); let rendu;
try { rendu = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { document.documentElement.classList.remove('js'); $('#intro')?.remove(); $$('.pas li,.pj').forEach((e) => { e.style.cssText = 'position:static;visibility:visible;transform:none'; }); throw new Error('WebGL indisponible : page affichée sans 3D'); }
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
 c=mix(c,fc*(.55+.75*g),f*.55*(1.-uSombre*.45));c=teinter(c,v);c+=r.w*vec3(1.,.62,.36)*(.6+1.5*bruit(v*7.+uTemps*.05));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;gl_FragColor=vec4(c,1.);}`, { t0: { value: tex('fond-0') }, t1: { value: tex('fond-1') }, t2: { value: tex('fond-2') }, uPar, uDef });
const VS = 'varying vec2 v;uniform vec4 uP,uUV;uniform float uRo;uniform vec2 uR;void main(){v=uUV.xy+uv*uUV.zw;vec2 p=position.xy*uP.zw;float c=cos(uRo),s=sin(uRo);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);gl_Position=vec4(uP.xy+p*vec2(uR.y/uR.x,1.),0.,1.);}';
const FS = 'uniform sampler2D tI;uniform vec4 uT;uniform float uTh;void main(){vec2 q=gl_FragCoord.xy/uR;vec4 r=regne(q);vec4 c=texture2D(tI,v);float w=uTh<-.5?1.:dot(un3(uTh),r.xyz);c.rgb=teinter(c.rgb*uT.y,q);c.rgb+=r.w*vec3(1.,.5,.25)*.8;c.a*=w*uT.a;if(c.a<.004)discard;gl_FragColor=c;}';
const sprite = (sc, ordre, t, th, w, h, uv = [0, 0, 1, 1]) => { const u = { tI: { value: t }, uP: { value: new T.Vector4(0, 0, w, h) }, uUV: { value: new T.Vector4(...uv) }, uRo: { value: 0 }, uT: { value: new T.Vector4(0, 1, 0, 1) }, uTh: { value: th } }; return { m: calque(sc, ordre, FS, u, VS), u, w, h }; };
/* lettres de pierre : A D | E M s'écartent pour laisser passer la tête */
const lettres = LETTRES.map((l) => ({ ...sprite(fond, 1, tex('logo-pierre'), -1, 1, 1, [(l.x + 16) / 572, 0, (l.w + 8) / 572, 1]), cx: (l.x + l.w / 2 - 266) / 532, ww: (l.w + 8) / 532 }));
const mob = () => AS < .85, largeurLogo = () => (mob() ? .92 * AS : Math.min(.70 * AS, 1.30)), Y_INTRO = .13, yLogo = () => (mob() ? .60 : .16);
calque(fond, 3, `void main(){vec4 r=regne(v);float g=bruit(v*vec2(.9,1.)+vec2(-uTemps*.012,.3))*.65+bruit(v*vec2(2.6,2.)+vec2(uTemps*.02,.1))*.35,f=smoothstep(.55,.0,v.y+(g-.5)*.55);${BRUME}gl_FragColor=vec4(teinter(fc*(.7+.5*g),v),f*.5*(1.-uSombre*.6));}`, {});
/* brume devant le personnage : elle avale le bas du hoodie */
const voile = calque(devant, 3, `uniform float uV,uHt;void main(){vec4 r=regne(v);float g=bruit(v*vec2(1.2,1.)+vec2(uTemps*.016,.6))*.6+bruit(v*vec2(2.9,2.1)-vec2(uTemps*.024,.1))*.4,f=smoothstep(uHt,-.04,v.y+(g-.5)*.34);${BRUME}gl_FragColor=vec4(teinter(fc*(.62+.6*g),v),f*uV);}`, { uV: { value: .8 }, uHt: { value: .27 } });
const avant = [0, 1, 2].map((t) => sprite(devant, 4, tex('avant-' + t), t, 1, 1));
const FLOT = [['roche-1', 0, -.84, .42, .17, .8, .3, .10], ['roche-3', 0, -.40, .78, .11, .3, .25, -.12], ['roche-4', 0, .42, .74, .085, .35, .8, .2], ['roche-1', 0, .86, .50, .15, .7, 2.2, -.1], ['roche-3', 0, -.68, -.16, .16, 1, -.75, .05, 1], ['roche-4', 0, .70, -.24, .10, .7, 0, .16, 1], ['roche-2', 0, .93, -.02, .12, .95, .9, -.08, 1],
  ['fleur-1', 1, -.62, .60, .085, .6, 0, .12], ['rose-4', 1, -.30, .74, .10, .5, .4, .08], ['fleur-1', 1, .86, .30, .11, .8, 1, -.1], ['rose-4', 1, .60, .66, .085, .4, 2, .1], ['fleur-2', 1, -.84, -.42, .075, .9, 2, .14, 1], ['fleur-1', 1, .88, -.52, .10, 1, 0, -.12, 1],
  ['mousse-1', 2, -.62, .30, .10, .5, .2, .05], ['mousse-4', 2, .30, .80, .08, .35, 1, .1], ['mousse-1', 2, .90, .10, .11, .7, 2, -.06], ['mousse-4', 2, -.9, -.32, .10, .95, .5, .07, 1]].map(([n, t, x, y, s, p, a, v, dv]) => ({ dv, ...sprite(dv ? devant : fond, dv ? 5 : 2, tex(n), t, s, s), x, y, p, a, v, s }));
let gr = 9; const R = () => { gr = (gr * 16807) % 2147483647; return gr / 2147483647; };
const petales = Array.from({ length: leger ? 14 : 30 }, (_, i) => { const s = .008 + R() * .020; return { ...sprite(i % 3 ? devant : fond, i % 3 ? 6 : 2, tex('petale'), 1, s, s), x: R() * 2.6 - 1.3, y: R() * 2.6 - 1.3, p: .3 + s * 28, k: R() * 6, vx: .02 + R() * .05, vy: .03 + R() * .06, s }; });

/* personnage */
prod.environment = studio(rendu); let A = null; const etui = new T.Group(); prod.add(etui); etui.rotation.order = 'YXZ';
const charge = creerAvatar(rendu, '', leger).then((a) => { A = a; etui.add(a.g); a.colle.fill(0); PATCH = Object.fromEntries(a.stickers.map((s, i) => [s.nom, { ...s, i, v: 0, k: 0 }])); taille(); rendu.compile(prod, cam); }); let PATCH = null;
charge.then(() => images).then(() => prets());

/* affiches en orbite */
const gA = new T.PlaneGeometry(2, 3, 20, 1), orbite = V.map((p, i) => { const t = ch.load(chemin(p.image)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const u = { tI: { value: t }, uC: { value: new T.Color(p.couleur) }, uB: { value: 0 }, uO: { value: 0 }, uL: { value: 1 }, uS: { value: 0 } };
  const m = new T.Mesh(gA, new T.ShaderMaterial({ uniforms: u, side: 2, transparent: true, toneMapped: false, vertexShader: 'varying vec2 v;uniform float uB;void main(){v=uv;vec3 p=position;p.z-=uB*p.x*p.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying vec2 v;uniform sampler2D tI;uniform vec3 uC;uniform float uO,uL,uS;void main(){vec2 q=abs(v-.5)*vec2(2.,3.)-vec2(1.,1.5)+.07;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.07,a=smoothstep(.006,-.006,d)*uO;if(a<.01)discard;vec3 c=texture2D(tI,(v-.5)*(1.-uS*.05)+.5).rgb;c*=uL;c+=uC*smoothstep(-.03,-.004,d)*.25;gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' }));
  m.visible = false; m.userData.i = i; prod.add(m); return { m, u }; });

/* mondes : 0 accueil, 1 parcours, puis un par vrai projet, puis le mur, terrains et contact */
const MONDES = [{ t: 0, cont: '#a9c6ff', cle: '#fff0de' }, { t: 1, cont: '#ff9fb8', cle: '#ffe6da' }, ...V.map((p) => { const c = new T.Color(p.couleur), h = {}; c.getHSL(h); const v = new T.Color().setHSL(h.h, Math.min(1, h.s * 1.05), borne(h.l, .30, .62)); return { t: 0, c: v, cont: '#' + v.clone().lerp(new T.Color('#fff'), .25).getHexString(), cle: '#fff3e6' }; }), { t: 1, cont: '#ff9fb8', cle: '#ffe6da' }, { t: 2, cont: '#dcefc6', cle: '#fffaf0' }, { t: 0, cont: '#a9c6ff', cle: '#fff0de' }];
const M_MUR = NP + 2, M_TERR = NP + 3, M_FIN = NP + 4; MONDES.forEach((m) => { m.cont = new T.Color(m.cont); m.cle = new T.Color(m.cle); });

/* ---------- 3. Parcours ----------
   Chaque étape : section, avancée en hauteurs d'écran, puis ce qui change (le reste garde sa valeur).
   x,y : place à l'écran (-1..1)   h : taille (part d'écran par unité)   fx,fy,fz : le point du corps placé en x,y
   ry,rx : rotations   sui : part du regard suivie   lx,ly : regard imposé   sr : sourire   sc : sourcils
   mo : monde   so : assombrir   la,ec : lettres   ro,av,vo : rochers, premier plan, brume   fl : flou   ex : vue éclatée   or,po : affiches */
let pistes = {}, haut = {}; const SECTIONS = ['top', 'definition', 'parcours', 'projets', 'mur', 'liste', 'terrains', 'contact'];
function parcours() {
  const m = mob(), d = (a, b) => (m ? b : a), c = (n) => (PATCH ? PATCH[n].c : [0, -2.6, .7]), ph = $('.phrase').getBoundingClientRect().top + scrollY;
  const patch = (n, h, x, y, ry) => { const p = c(n); return { fx: p[0], fy: p[1], fz: p[2], h, x, y, ry, rx: .02 }; }, tete = { fx: 0, fy: -.15, fz: 0 };
  const E = [
    ['top', 0, { x: 0, y: d(.12, -.02), h: d(.205, .135), ...tete, ry: 0, rx: 0, sui: 1, lx: 0, ly: 0, sr: .85, sc: 0, mo: 0, so: 0, la: 1, ec: 0, ro: 1, av: 1, vo: .7, fl: 0, ex: 0, or: 0, po: 0 }],
    ['top', .55, { ec: .25, h: d(.23, .15) }], ['top', 1.15, { la: 0, ec: 1.1, av: 0, sr: .5, ry: .5 }],
    ['definition', 0, { x: d(.44, .1), y: d(.10, .40), h: d(.255, .155), ry: d(-.42, -.2), lx: d(-.55, -.1), ly: d(0, .5), so: .35, ro: .6, sr: .25 }], ['definition', 1.4, { ry: d(-.28, .1), h: d(.275, .16), sr: .95, sc: .6 }],
    ['parcours', -.35, { x: d(.42, 0), y: .1, h: d(.27, .18), so: d(.40, .55), ro: 0, sr: .5, sc: 0, lx: 0, ly: .3, mo: 0, sui: .3 }],
    ['parcours', .25, { mo: 1, ...patch('bac', d(.80, .50), d(.36, .05), d(.02, .38), .42), fl: 1, vo: d(0, 1) }], ['parcours', .85, { ry: .20, h: d(.86, .54) }],
    ['parcours', 1.40, { ...patch('mmi', d(.72, .44), d(.38, 0), d(.0, .38), -.08) }], ['parcours', 2.0, { ry: .14, h: d(.77, .47) }],
    ['parcours', 2.55, { ...patch('paris', d(.80, .50), d(.36, 0), d(.0, .38), -.55) }], ['parcours', 3.15, { ry: -.30, h: d(.86, .54) }],
    ['parcours', 3.70, { fx: 0, fy: -2.85, fz: .7, h: d(.36, .27), x: d(.44, 0), y: d(-.10, .30), ry: .30, fl: .5, vo: d(.7, 1) }], ['parcours', 4.30, { ry: -.22 }],
    ['parcours', 4.80, { ...tete, x: d(.42, 0), y: d(.12, .42), h: d(.30, .20), ry: -.10, rx: 0, sr: 1, sc: 1, sui: .8, ly: 0, fl: 0, vo: .5 }], ['parcours', 5.4, { ry: .05 }],
    ['phrase', -.1, { x: d(.54, 0), y: d(-.44, -.62), h: d(.27, .17), sr: .7, sc: 0, so: .25, ro: .8, vo: d(.8, .3) }], ['phrase', .6, { y: d(-.22, -.46), ry: -.25, sui: 1 }],
    ['projets', -.25, { mo: 1, or: 0, po: 0 }], ['projets', .25, { mo: 2, x: d(.10, 0), y: d(.13, .42), h: d(.178, .118), ry: .10, or: 1, so: .30, ro: .5, vo: .7, sui: .45, lx: d(.45, .1), sr: .8, po: 0 }],
    ['projets', .45, { po: 0 }], ['projets', .45 + (NP - 1) * PAS, { po: NP - 1, mo: NP + 1 }],
    ['mur', -.8, { or: 1, mo: NP + 1 }], ['mur', -.1, { or: 0, mo: M_MUR, ...tete, x: 0, y: d(-.62, -.24), h: d(.172, .125), ry: -.25, rx: -.24, so: .72, ro: .5, vo: d(.35, .5), sui: .3, lx: 0, ly: -1, sr: .9, sc: .6 }], ['mur', 1.6, { ry: .25, rx: -.28, sr: 1 }],
    ['liste', .9, { mo: M_MUR }], ['liste', .91, { rx: 0, ly: 0, sc: 0, mo: M_TERR, po: NP - 1, x: 0, y: .06, h: d(.16, .125), fx: 0, fy: -1.0, fz: 0, ry: -.5, so: 0, ro: 1, vo: .75, lx: 0, sui: .8, sr: .7 }],
    ['terrains', -.2, { ex: 0, ry: -.4 }], ['terrains', .25, { ex: 0 }], ['terrains', 1.15, { ex: 1, ry: .1, h: d(.150, .104), y: d(.03, -.10) }], ['terrains', 2.45, { ex: 1, ry: .35, sui: .8 }],
    ['terrains', 3.0, { ex: 0, ry: 0, mo: M_TERR }], ['contact', -.35, { mo: M_TERR }],
    ['contact', .25, { mo: M_FIN, ...tete, x: 0, y: d(-.02, -.02), h: d(.19, .125), la: 1, ec: .5, av: 1, vo: .7, sr: .8, sc: .3, sui: 1, so: 0 }], ['contact', 1.3, { y: d(.08, -.02), ec: 0, h: d(.205, .135), sr: 1, sc: .5 }],
  ];
  haut = { phrase: ph }; for (const id of SECTIONS) haut[id] = document.getElementById(id).getBoundingClientRect().top + scrollY;
  pistes = {}; const v0 = {}; for (const [id, f, v] of E) { Object.assign(v0, v); const y = haut[id] + f * H; for (const k in v0) (pistes[k] ||= []).push([y, v0[k]]); }
  for (const k in pistes) for (let i = 1; i < pistes[k].length; i++) if (pistes[k][i][0] < pistes[k][i - 1][0]) pistes[k][i][0] = pistes[k][i - 1][0] + .01;
}
const LIN = { po: 1 }; let y = 0, vy = 0, der = 0;
const lire = (k) => { const p = pistes[k]; if (y <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (y < p[i][0]) { const a = p[i - 1], b = p[i], t = (y - a[0]) / (b[0] - a[0]); return mix(a[1], b[1], LIN[k] ? t : doux(t)); } return p[p.length - 1][1]; };
function taille() {
  W = innerWidth; H = cv.clientHeight || innerHeight; AS = W / H; rendu.setPixelRatio(DPR); rendu.setSize(W, H, false); cam.aspect = AS; cam.updateProjectionMatrix(); U.uR.value.set(W * DPR, H * DPR); cible?.dispose(); cible = null; parcours();
  voile.material.uniforms.uHt.value = mob() ? .46 : .27; const lw = Math.max(1, AS / 1.05); avant.forEach((a) => { a.w = lw; a.h = lw * .35; });
}

/* ---------- 4. Boucle ---------- */
let entree = 0, lettresVues = false, ouvert = false, ficheOuverte = false, actif = 0, survole = -1; const v3 = new T.Vector3(), rayon = new T.Raycaster(), v2 = new T.Vector2();
const jauge = $('.jauge i'), nav = $('.nav'), mots = $$('#mots span'), etapes = $$('#pas li'), crans = $$('#crans li'), fiches = $$('.pj'), num = $('#num'), barre = $('.proj__n i'), b1 = $('#b1'), b2 = $('#b2'), legendes = $$('#pieces li').map((e) => ({ e, n: e.dataset.p })), traits = $('#traits'), mur = $('#rangs'), rangs = $$('.rang'), ap = $('#apercu'), vues = [...ap.children];
legendes.forEach((l) => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = '<path pathLength="1"/><circle r="3.5"/>'; traits.append(g); l.t = g.firstChild; l.r = g.lastChild; });
const classe = (l, i) => l.forEach((e, k) => { e.classList.toggle('on', k === i); e.classList.toggle('suit', k > i); });
const palier = (p) => { const i = Math.floor(p), f = p - i; return i + pas(.26, .78, f); };

function image(t, dt) {
  y = lenis ? lenis.animatedScroll : scrollY; vy = mix(vy, (y - der) / Math.max(dt, .001) / H, .15); der = y; if (!A) return;
  const a = 1 - Math.exp(-dt * 5), L = lire; souris.x += (souris.tx - souris.x) * a; souris.y += (souris.ty - souris.y) * a; U.uTemps.value = t; uPar.value.set(souris.x, souris.y); uDef.value = Math.sin(t * .1) * .1;
  // monde courant ; pendant les projets, il change en même temps que l'affiche
  const or = L('or'), po = palier(borne(L('po'), 0, NP - 1)), rP = (y - haut.projets) / H; let mo = L('mo'); if (rP > .25 && y < haut.mur - H * .8) mo = 2 + po; const i0 = Math.min(MONDES.length - 2, Math.floor(mo)), fm = mo - i0, ma = MONDES[i0], mb = MONDES[i0 + 1];
  U.uDe.value = ma.t; U.uVers.value = mb.t; U.uM.value = fm; ma.c ? U.uTA.value.set(ma.c.r, ma.c.g, ma.c.b, .92) : U.uTA.value.w = 0; mb.c ? U.uTB.value.set(mb.c.r, mb.c.g, mb.c.b, .92) : U.uTB.value.w = 0; if (ma.c) U.uTA.value.set(...ma.c.clone().convertLinearToSRGB().toArray(), .92); if (mb.c) U.uTB.value.set(...mb.c.clone().convertLinearToSRGB().toArray(), .92); U.uSombre.value = L('so');
  A.U.uCont.value.copy(ma.cont).lerp(mb.cont, fm); A.lumieres.contre.color.copy(A.U.uCont.value); A.lumieres.cle.color.copy(ma.cle).lerp(mb.cle, fm); const som = L('so'); A.lumieres.cle.intensity = 2.9 - som * .5; A.lumieres.contre.intensity = 2.0; A.U.uCont2.value = 1.15; prod.environmentIntensity = .95 - som * .25;

  // personnage
  const k = L('h') * VH, x = L('x'), yy = L('y') - (1 - entree) * 1.9, fl = L('fl'); etui.scale.setScalar(k); etui.rotation.set(L('rx'), L('ry'), 0); v3.set(L('fx'), L('fy'), L('fz')).multiplyScalar(k).applyEuler(etui.rotation); etui.position.set(x * VH / 2 * AS - v3.x, yy * VH / 2 - v3.y + Math.sin(t * .8) * .03, -v3.z); U.uFoyer.value.set(x * .5 + .5, yy * .5 + .5);
  const s = L('sui'), passe = or > .5 ? Math.exp(-(((po % 1) - .30) ** 2) / .006) : 0, cx = borne(souris.x - x * .9, -1, 1), cy = borne(souris.y + yy * .8, -1, 1);
  A.maj(t, dt, { regard: { x: borne((fin && souris.px >= 0 ? cx : Math.sin(t * .45) * .35) * s + L('lx'), -1, 1), y: borne((fin && souris.px >= 0 ? cy : Math.sin(t * .31) * .15) * s + L('ly'), -1, 1) }, tete: 1, sourire: borne(L('sr') + (survole >= 0 ? .4 : 0)), sourcil: L('sc') + (survole >= 0 ? .5 : 0), ferme: passe, lacet: etui.rotation.y, vy: borne(vy * .25, -1.2, 1.2) }); A.eclater(L('ex'));
  // les patchs se collent un à un le long du parcours
  const rp = (y - haut.parcours) / H, n = Math.floor((rp + .45) / 1.15); for (const nom in PATCH) { const p = PATCH[nom], but = n >= ORDRE[nom] && rp > ORDRE[nom] * 1.15 + (DELAI[nom] || 0) ? 1 : 0; const h = Math.min(dt, .04); p.v += ((but - p.k) * 90 - p.v * (but ? 9 : 16)) * h; p.k = Math.max(0, p.k + p.v * h); A.colle[p.i] = p.k < .01 ? 0 : p.k; }

  // affiches en orbite autour de la tête
  const m = mob(), RR = m ? 2.7 : 4.5, ax = x * VH / 2 * AS, ay = yy * VH / 2;
  orbite.forEach((o, i) => { const e = i - po, op = or * borne(4.6 - Math.abs(e)); o.m.visible = op > .01; if (!o.m.visible) return;
    const th = e >= 0 ? (m ? .0 : .98) + e * (m ? .75 : .66) : e > -1 ? (m ? .0 : .98) + e * (m ? 2.4 : 3.1) : (m ? -2.4 : -2.12) + (e + 1) * .5, w = Math.exp(-((e / .34) ** 2)), arr = 1 - Math.cos(th);
    const px = Math.sin(th) * RR * (m ? .95 : 1.12), pz = Math.cos(th) * RR * .8, py = -e * (e > 0 ? .30 : .55) - .1 + Math.sin(t * .7 + i) * .06;
    o.m.position.set(ax + mix(px * (e < 0 && !m ? .84 : 1), m ? 0 : AS * 5 - ax - (m ? 0 : 2.75), w), ay + mix(py, m ? -2.3 : -.75, w) - (1 - or) * 5, mix(pz, m ? 3.2 : 2.2, w)); o.m.rotation.set(-souris.y * .10 * w, mix(Math.sin(th) * -.45, m ? souris.x * .1 : -.20 + souris.x * .16, w), (1 - w) * .09 * Math.sin(i * 2)); const sc = mix(m ? .5 : .74, m ? .80 : 1.62, w) * mix(.5, 1, or); o.m.scale.setScalar(sc * (survole === i ? 1.04 : 1));
    o.u.uB.value = mix(.13, .015, w); o.u.uO.value = op; o.u.uL.value = mix(borne(1.05 - arr * .32, .35, 1), 1, w); o.u.uS.value = survole === i ? 1 : 0; o.m.renderOrder = pz > 0 ? 3 : 0; });

  // lettres
  const la = L('la'), ec = L('ec'), enBas = y > haut.contact - H, lw = largeurLogo(), ecart = m ? 0 : .235 * doux(borne(entree * 1.5 - .1)), Y = mix(Y_INTRO, yLogo(), doux(borne(entree * 1.5 - .1)));
  lettres.forEach((l, i) => { const g = 1 + ec * (1 + Math.abs(l.cx) * .6), px = l.cx * lw * g + Math.sign(l.cx) * ecart, hh = lw * 141 / 532; l.u.uP.value.set(px / AS * 2 + souris.x * .012, Y + (enBas ? 0 : ec * .12) - souris.y * .012 + Math.sin(t * .7 + i) * .004, l.ww * lw * (1 + ec * .12), hh * (1 + ec * .12)); l.u.uRo.value = l.cx * ec * -.12; l.u.uT.value.set(0, .80, 0, (lettresVues ? 1 : 0) * borne(la) * (1 - borne((ec - .55) * 1.8))); });
  // rochers, pétales, premier plan
  const ro = L('ro'), av = L('av'), arrive = 1 - (1 - entree) ** 3, dy = Math.sin(y / H * .9) * .10 + (y < haut.definition ? y / H * .22 : 0);
  for (const f of FLOT) { const e2 = (1 - arrive) * 1.4; f.u.uP.value.set(f.x * (1 + e2) + souris.x * f.p * .06, f.y * (1 + e2) + dy * f.p - souris.y * f.p * .08 + Math.sin(t * .5 + f.x * 9) * .018 * f.p, f.s, f.s); f.u.uRo.value = f.a + t * f.v * .6; f.u.uT.value.w = ro * arrive * (f.dv ? 1 - or : 1); }
  for (const p of petales) { p.y -= (p.vy - vy * .10 * p.p) * dt; p.x += (p.vx + Math.sin(t + p.k) * .03) * dt; if (p.y < -1.3) p.y += 2.6; if (p.y > 1.3) p.y -= 2.6; if (p.x > 1.3) p.x -= 2.6; p.u.uP.value.set(p.x + souris.x * p.p * .05, p.y, p.s, p.s * (.35 + .65 * Math.abs(Math.cos(t * .9 + p.k)))); p.u.uRo.value = p.k + t * .7; }
  avant.forEach((q) => { q.u.uP.value.set(souris.x * .03, -1 + q.h * .92 - (1 - av) * .9 - (1 - arrive) * .7 - souris.y * .03, q.w * 1.05, q.h * 1.05); q.u.uT.value.w = borne(av * 1.5); }); avant[0].u.uT.value.y = .62; voile.material.uniforms.uV.value = L('vo') * arrive;

  interfaceDom(t, dt, po, or, mo);
  if (y > haut.liste + 30 && y + H < haut.liste + $('#liste').offsetHeight - 40) return;
  if (window.__saute) return;
  rendu.setRenderTarget(null); rendu.clear(); rendu.render(fond, cam); rendu.clearDepth();
  if (fl > .02 && !leger) {
    cible ||= new T.WebGLRenderTarget(W * DPR, H * DPR, { samples: 4, type: T.HalfFloatType, depthTexture: new T.DepthTexture(W * DPR, H * DPR) });
    rendu.setRenderTarget(cible); rendu.setClearColor(0, 0); rendu.clear(); rendu.render(prod, cam); rendu.setRenderTarget(null); flou.u.tC.value = cible.texture; flou.u.tD.value = cible.depthTexture; flou.u.uF.value = .030 * fl; flou.u.uPl.value.set(cam.near, cam.far, cam.position.z); rendu.render(flou.s, cam);
  } else rendu.render(prod, cam);
  rendu.render(devant, cam);
}
const ORDRE = { bac: 0, mmi: 1, paris: 2, ballon: 3, damier: 3, manette: 3, vinyle: 3, coccinelle: 3, fleches: 3, curseur: 3, macaron: 4, coeur: 4 }, DELAI = { bac: .12, mmi: .12, paris: .12, ballon: -.02, damier: .06, manette: .14, vinyle: .22, coccinelle: .30, fleches: .38, curseur: .46, macaron: -.1, coeur: .1 };

const ANCRES = { cheveux: [.62, 1.12, .35, 0, .95, 0], yeux: [.40, .02, .78, 0, 0, 0], sourire: [-.30, -.56, .74, 0, 0, 0], patchs: [-.68, -2.54, .75, -.1, -.72, .5], hoodie: [1.30, -2.62, .22, 0, -.72, 0] }, PLACES = { cheveux: [.71, .15], yeux: [.74, .41], sourire: [.10, .44], patchs: [.07, .74], hoodie: [.77, .68] };
function interfaceDom(t, dt, po, or, mo) {
  const max = document.documentElement.scrollHeight - innerHeight; jauge.style.transform = `translateY(${borne(y / max) * 63}px)`; const clair = mo > M_TERR - .5 && mo < M_FIN - .45 && y > haut.terrains - 40; if (clair !== nav.clair) { nav.clair = clair; document.body.classList.toggle('jour', clair); }
  // définition : les mots s'allument
  const rd = (y - haut.definition) / H; if (rd > -1 && rd < 2.2) mots.forEach((e, i) => e.classList.toggle('on', rd > .05 + i / mots.length * 1.15));
  // parcours
  const rp = (y - haut.parcours) / H; if (rp > -1.2 && rp < 6.6) { const n = rp > -.1 && rp < 5.75 ? Math.min(4, Math.floor((rp + .25) / 1.15)) : -1; if (n !== etapes.n) { classe(etapes, n); etapes.n = n; } crans.forEach((c, i) => c.style.setProperty('--k', borne((rp + .25 - i * 1.15) / 1.15))); }
  // bandes
  const bh = (y - haut.phrase) / H; if (bh > -1.2 && bh < 1.8) { const w = b1.scrollWidth / 4; b1.style.transform = `translateX(${-((t * 60 + y * .5) % w)}px)`; b2.style.transform = `translateX(${((t * 60 + y * .5) % (b2.scrollWidth / 4)) - b2.scrollWidth / 4}px)`; }
  // projets
  const vuP = or > .75 && y < haut.mur ? Math.round(po) : -1; if (vuP !== fiches.n) { classe(fiches, vuP); fiches.n = vuP; if (vuP >= 0) { actif = vuP; num.textContent = deux(vuP + 1); } } barre.style.setProperty('--k', (po + 1) / NP); barre.parentNode.style.opacity = barre.parentNode.nextElementSibling.style.opacity = borne(or * 3 - 2);
  if (fin && or > .75 && y < haut.mur - H * .8 && !ficheOuverte) { const i = viser(souris.px, souris.py); if (i !== survole) { survole = i; document.body.classList.toggle('main', i >= 0); } } else if (survole >= 0) { survole = -1; document.body.classList.remove('main'); }
  // mur : il bascule vers l'écran en arrivant, puis les rangées filent en sens contraires
  if (!vues.ok && y > haut.projets - H) { vues.ok = true; $$('img[data-src]').forEach((v) => { v.src = v.dataset.src; }); }
  const rm = (y - haut.mur) / H; if (rm > -1.05 && rm < 2.6 && !$('#mur').hidden) { const k = pas(-.95, .05, rm); mur.style.transform = `perspective(1100px) translateY(${(1 - k) * 46}vh) rotateX(${mix(62, -9, k)}deg) rotateZ(${mix(-7, 0, k)}deg)`;
    rangs.forEach((e, i) => { const w = e.scrollWidth / 3, a = ((calme ? 0 : t * (22 + i * 7)) + (y - haut.mur + H) * (.30 + i * .08)) % w; e.style.transform = `translateX(${i % 2 ? a - w * 1.5 : -a - w * .5}px) skewX(${borne(vy * (i % 2 ? 3 : -3), -9, 9)}deg)`; }); }
  // terrains : les légendes accrochées au personnage
  const r = (y - haut.terrains) / H, vis = r > .3 && r < 3.1; if (vis || legendes.vis) { legendes.vis = vis; etui.updateMatrixWorld(); const ex = lire('ex'), m = mob(), mg = parseFloat(getComputedStyle($('#terrains')).paddingLeft), seul = Math.floor(borne((r - .8) / 1.7, 0, .999) * 5);
    legendes.forEach((l, i) => { const q = ANCRES[l.n], o = vis ? (m ? (i === seul ? borne((r - .7) * 6) * borne((2.6 - r) * 6) : 0) : borne((r - .75 - i * .10) * 4) * borne((2.7 - r) * 5)) : 0; l.o = mix(l.o || 0, o, calme ? 1 : 1 - Math.exp(-dt * 9)); if (l.o < .004) { l.e.style.opacity = 0; l.t.style.setProperty('--k', 0); l.r.setAttribute('r', 0); return; }
      v3.set(q[0] + q[3] * ex, q[1] + q[4] * ex, q[2] + q[5] * ex).applyMatrix4(etui.matrixWorld).project(cam); const px = (v3.x * .5 + .5) * W, py = (-v3.y * .5 + .5) * H; let lx, ly, bx, by; const [gx, gy] = PLACES[l.n], g = gx < .5; l.e.classList.toggle('g', g && !m);
      if (m) { const b = l.e.offsetTop; lx = 0; ly = 0; bx = mg + 6; by = b - 8; l.e.style.transform = `translateY(${(1 - l.o) * 20}px)`; } else { const lw = l.e.offsetWidth; lx = gx * W - mg; ly = gy * H; bx = g ? gx * W + lw + 14 : gx * W - 14; by = ly + 34; l.e.style.transform = `translate(${lx + (g ? -1 : 1) * (1 - l.o) * 26}px,${ly}px)`; }
      l.e.style.opacity = l.o; const mx = m ? bx : mix(px, bx, .6); l.t.setAttribute('d', `M${px} ${py}L${mx} ${m ? mix(py, by, .8) : by}L${bx} ${by}`); l.t.style.setProperty('--k', l.o); l.r.setAttribute('cx', px); l.r.setAttribute('cy', py); l.r.setAttribute('r', 3.5 * l.o); }); }
}
const viser = (px, py) => { if (px < 0) return -1; v2.set(px / W * 2 - 1, -(py / H) * 2 + 1); rayon.setFromCamera(v2, cam); const h = rayon.intersectObjects(orbite.filter((o) => o.m.visible).map((o) => o.m))[0]; return h ? h.object.userData.i : -1; };

/* ---------- 5. Interactions ---------- */
let lenis = null; if (!calme && window.Lenis) lenis = new window.Lenis({ lerp: .09, wheelMultiplier: .9 });
const aller = (v, o = {}) => (lenis ? lenis.scrollTo(v, { duration: 1.8, ...o }) : scrollTo({ top: v }));
const CIBLE = { parcours: .35, projets: .45, terrains: 1.3, contact: 1.3 }, versProjet = (i) => haut.projets + (.45 + i * PAS) * H;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ouvre]'); if (b) return ouvrirFiche(+b.dataset.ouvre, e);
  const a = e.target.closest('a[href^="#"]'); if (a) { const id = a.getAttribute('href').slice(1); if (haut[id] === undefined) return; e.preventDefault(); const f = CIBLE[id] || 0; aller(haut[id] + f * H, { duration: 2.4 }); return; }
  if (e.target === cv && fiches.n >= 0) { const i = viser(e.clientX, e.clientY); if (i < 0) return; if (i === actif) ouvrirFiche(i, e); else aller(versProjet(i), { duration: 1.4 }); }
});
let yN = 0; addEventListener('scroll', () => { const n = scrollY; if (Math.abs(n - yN) > 6) { nav.classList.toggle('cache', n > yN && n > H * .3); yN = n; } }, { passive: true }); nav.addEventListener('focusin', () => nav.classList.remove('cache'));
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; souris.px = e.clientX; souris.py = e.clientY; if (!calme) { souris.tx = e.clientX / W * 2 - 1; souris.ty = e.clientY / H * 2 - 1; } }, { passive: true });

/* aperçu qui suit la souris dans l'index */
const pos = { x: 0, y: 0 };
if (fin) { $('#lignes').addEventListener('pointerover', (e) => { const b = e.target.closest('button'); if (!b) return; ap.classList.add('vu'); ap.classList.toggle('large', !P[b.dataset.ouvre].reel); vues.forEach((v, i) => v.classList.toggle('on', i === +b.dataset.ouvre)); }); $('#lignes').addEventListener('pointerleave', () => ap.classList.remove('vu')); }

/* fiche d'un projet */
const fiche = $('#fiche'), dedans = $('.fiche__in');
function ouvrirFiche(i, e) {
  const p = P[i], n = (i + 1) % P.length, s = P[n], g = p.galerie || [{ image: p.image, legende: '' }]; const deja = fiche.open;
  fiche.style.setProperty('--c', p.couleur); fiche.style.setProperty('--e', p.e); fiche.style.setProperty('--x', (e?.clientX || W / 2) + 'px'); fiche.style.setProperty('--y', (e?.clientY || H / 2) + 'px'); fiche.setAttribute('data-lenis-prevent', '');
  dedans.innerHTML = `<button class="fiche__x" type="button" aria-label="Fermer le projet">✕</button><div class="fiche__h${p.titre.length > 18 ? ' long' : ''}"><div><p class="kick">${infos(p)}</p><h2 id="fiche-t">${sur(p.titre)}</h2></div><p>${sur(p.description)}</p></div><div class="fiche__g">${g.map((m) => `<figure${m.demi ? ' class="demi"' : ''}>${m.video ? `<video src="${chemin(m.video)}" poster="${chemin(m.image)}" controls loop muted playsinline preload="metadata"${calme ? '' : ' autoplay'} aria-label="${sur(m.legende)}"></video>` : `<img src="${chemin(m.image)}" alt="${sur(m.legende || p.titre)}" loading="lazy">`}${m.legende ? `<figcaption>${sur(m.legende)}</figcaption>` : ''}</figure>`).join('')}</div><button class="fiche__s" type="button" data-ouvre="${n}"><small>Projet suivant</small>${sur(s.titre)} →</button>`;
  fiche.classList.remove('ferme'); if (!deja) { lenis?.stop(); fiche.showModal(); } else { fiche.style.animation = 'none'; fiche.offsetWidth; fiche.style.animation = ''; } fiche.scrollTop = 0; ap.classList.remove('vu'); setTimeout(() => { ficheOuverte = fiche.open; }, 900); fiche.i = i;
}
const fermer = () => { if (!fiche.open || fiche.classList.contains('ferme')) return; ficheOuverte = false; fiche.classList.add('ferme'); setTimeout(() => { fiche.close(); dedans.replaceChildren(); fiche.classList.remove('ferme'); lenis?.start(); }, calme ? 20 : 480); };
fiche.addEventListener('click', (e) => { if (e.target.closest('.fiche__x')) fermer(); }); fiche.addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });

let tT; const dire = (t) => { const e = $('#toast'); e.textContent = t; e.classList.add('vu'); clearTimeout(tT); tT = setTimeout(() => e.classList.remove('vu'), 3600); };
$('#ecrire').addEventListener('click', () => { if (PATCH) for (const n in PATCH) PATCH[n].v = 5; if (CONTACT.email) location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent('Proposition de stage')}`; else dire('Mon adresse arrive ici très bientôt.'); });
const son = $('.son'); son.addEventListener('click', () => { const on = son.getAttribute('aria-pressed') !== 'true'; son.setAttribute('aria-pressed', on); vent(on); }); document.addEventListener('visibilitychange', () => { if (son.getAttribute('aria-pressed') === 'true') vent(!document.hidden); });

const vus = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting && ouvert) e.target.classList.add('vu'); else if (!e.isIntersecting && e.boundingClientRect.top > 0) e.target.classList.remove('vu'); }), { rootMargin: '0px 0px -7% 0px' });
const ouvrir = () => { ouvert = true; $$('.rv,.fd').forEach((e) => vus.observe(e)); nav.classList.remove('attente'); document.body.classList.remove('fige'); lenis?.start(); };
taille(); let largeur = innerWidth; addEventListener('resize', () => { if (!fin && innerWidth === largeur) return; largeur = innerWidth; taille(); }); document.fonts?.ready.then(parcours); addEventListener('load', parcours);
const h0 = performance.now(); let av0 = h0, lent = 0, nImg = 0;
const boucle = (n) => { requestAnimationFrame(boucle); if (window.__pause) return; const dt = Math.min(.06, (n - av0) / 1000); av0 = n; lenis?.raf(n);
  if (ap.classList.contains('vu')) { pos.x += (souris.px - pos.x) * .14; pos.y += (souris.py - pos.y) * .14; ap.style.transform = `translate(${pos.x}px,${pos.y}px) rotate(${borne((souris.px - pos.x) * .06, -12, 12)}deg)`; }
  if (ficheOuverte) return; image((n - h0) / 1000, dt);
  if (++nImg > 90 && DPR > 1 && !document.hidden) { lent = mix(lent, dt, .05); if (lent > .028) { DPR = Math.max(1, DPR - .3); lent = 0; nImg = 0; taille(); } } };
requestAnimationFrame(boucle);

const entrer = (d = 2.1) => window.gsap.to({ v: 0 }, { v: 1, duration: d, ease: 'expo.out', onUpdate() { entree = this.targets()[0].v; } });
if (calme || location.hash || new URLSearchParams(location.search).has('direct')) {
  $('#intro').remove(); lettresVues = true; entree = 1; ouvrir(); const h = location.hash.slice(1); const la = () => haut[h] !== undefined && scrollTo(0, haut[h] + (CIBLE[h] || 0) * H); la(); if (h) addEventListener('load', () => setTimeout(la, 60), { once: true });
} else {
  scrollTo(0, 0); document.body.classList.add('fige'); nav.classList.add('attente'); lenis?.stop();
  const cibleI = () => ({ w: largeurLogo() * H * 572 / 532, x: W / 2, y: H / 2 * (1 - Y_INTRO) }), secours = new Promise((r) => setTimeout(r, 12000));
  const tli = jouerIntro({ cible: cibleI, pret: Promise.race([pret, secours]), fin: () => { lettresVues = true; ouvrir(); if (!entree) entrer(); } }); tli.add(() => { lettresVues = true; entrer(); }, '-=.05');
}
/* Crochets pour les contrôles automatiques */
window.__adem = { pret, haut: () => haut, H: () => H, versProjet, pose: (yy, t = 3) => { window.__pause = true; if (lenis) lenis.scrollTo(yy, { immediate: true, force: true }); else scrollTo(0, yy); entree = 1; for (let i = 0; i < 24; i++) { window.__saute = i < 23; image(t + i * .05, .05); } } };
