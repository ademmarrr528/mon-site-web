/* Le personnage : maillage sculpté par outils/sculpter.mjs, habillé et animé ici. Aucun modèle ni photo importés. */
import * as T from 'three';
import { dessinerAtlas } from './autocollants.js';

const mix = (a, b, t) => a + (b - a) * t, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const PIVOT = new T.Vector3(0, -1.35, -.16);

/* Déformations partagées par la peau, les dents et les autocollants : la grimace devient sourire, puis la tête tourne et le cou suit */
const VISAGE = /* glsl */`
uniform vec3 uTete,uPivot; uniform float uSourire;
mat3 tourne(vec3 a){float cx=cos(a.x),sx=sin(a.x),cy=cos(a.y),sy=sin(a.y),cz=cos(a.z),sz=sin(a.z);
 mat3 X=mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx),Y=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy),Z=mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.);return Y*X*Z;}
vec3 mimique(vec3 p){float dx=p.x-.01,dy=p.y+.885,w=exp(-pow(abs(dx)/.60,4.)-pow(abs(dy)/.25,4.))*smoothstep(.25,.65,p.z);
 vec2 j=vec2(abs(p.x)-.44,p.y+.42);float q=exp(-dot(j,j)/.045)*smoothstep(.25,.65,p.z);
 float c2=dx*dx/(1.+pow(abs(dx)/.42,4.));p.y+=uSourire*w*(2.3*c2-.055-.15*dx);p.x+=uSourire*w*dx*.10;p+=uSourire*q*vec3(sign(p.x)*.01,.022,.03);return p;}
float poidsTete(float y){return smoothstep(-2.15,-1.10,y);}`;
const BRUIT = /* glsl */`float h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bosse(vec3 n,float e,float k){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-k*sign(d)*(dFdx(e)*r1+dFdy(e)*r2));}`;

function lire(man, buf, nom) {
  const d = man.pieces[nom], g = new T.BufferGeometry(), q = new Uint16Array(buf, d.p, d.n * 4), pos = new Float32Array(d.n * 3), n4 = new Int8Array(buf, d.nr, d.n * 4), n3 = new Int8Array(d.n * 3);
  for (let i = 0; i < d.n; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = d.lo[k] + q[i * 4 + k] / 65535 * (d.hi[k] - d.lo[k]); n3[i * 3 + k] = n4[i * 4 + k]; }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(n3, 3, true)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(buf, d.c, d.n * 4), 4, true));
  g.setIndex(new T.BufferAttribute(d.u32 ? new Uint32Array(buf, d.i, d.ni) : new Uint16Array(buf, d.i, d.ni), 1)); g.computeBoundingSphere(); return g;
}
/* Boucles : un tube effilé le long de chaque mèche, réunis dans un seul maillage */
function meches(man, buf, COTES) {
  const d = man.pieces.boucles, n1 = d.seg + 1, src = new Int16Array(buf, d.p, d.n * n1 * 3), P = [], N = [], A = [], I = [], [a, b, t, u, w, c] = Array.from({ length: 6 }, () => new T.Vector3());
  const pt = (m, s, v) => { const o = (m * n1 + borne(s, 0, d.seg)) * 3; return v.set(src[o] / 12000, src[o + 1] / 12000, src[o + 2] / 12000); };
  for (let m = 0; m < d.n; m++) { u.set(.3, 1, .2); const o = P.length / 3, h = (m * .618) % 1;
    for (let s = 0; s <= d.seg; s++) { t.subVectors(pt(m, s + 1, a), pt(m, s - 1, b)).normalize(); u.addScaledVector(t, -u.dot(t)).normalize(); w.crossVectors(t, u); pt(m, s, c); const k = s / d.seg, r = d.e[m] * (Math.pow(Math.max(0, 1 - k ** 5), .5) * (1 - .28 * k)) * (.75 + .25 * Math.min(1, k * 6));
      for (let j = 0; j < COTES; j++) { const th = j / COTES * 6.2832, x = Math.cos(th), y = Math.sin(th); P.push(c.x + (u.x * x + w.x * y) * r, c.y + (u.y * x + w.y * y) * r, c.z + (u.z * x + w.z * y) * r); N.push(u.x * x + w.x * y, u.y * x + w.y * y, u.z * x + w.z * y); A.push(k, h, th); }
      if (s) for (let j = 0; j < COTES; j++) { const e = o + (s - 1) * COTES, j2 = (j + 1) % COTES; I.push(e + j, e + j2, e + COTES + j, e + j2, e + COTES + j2, e + COTES + j); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(A, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
}

/* Lumière de studio, dessinée en code */
export function studio(rendu) {
  const s = new T.Scene(); s.background = new T.Color('#23272a');
  const p = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  p('#fff0dc', 2.6, 5, 5, -5, 4, 5); p('#c4d8ff', 2.6, 2, 7, 7, 1.5, -2.5); p('#ffffff', 1.3, 7, 3, 0, 7, 1); p('#a9c0ff', 1.6, 2, 7, -7, 1, -3.5); p('#7d8a92', .35, 9, 4, 0, -6, 4);
  const g = new T.PMREMGenerator(rendu), t = g.fromScene(s, .05).texture; g.dispose(); return t;
}

let cle = 0;
export async function creerAvatar(rendu, base = '') {
  const [man, buf] = await Promise.all([fetch(base + 'modele/adem.json').then((r) => r.json()), fetch(base + 'modele/adem.bin').then((r) => r.arrayBuffer())]);
  const U = { uTete: { value: new T.Vector3() }, uPivot: { value: PIVOT }, uSourire: { value: 0 }, uSouffle2: { value: 0 }, uT: { value: 0 }, uInertie: { value: new T.Vector3() }, uCle: { value: new T.Vector3(-.52, .52, .72).normalize() }, uCleC: { value: new T.Color('#fff') }, uCont: { value: new T.Color('#a9c6ff') }, uCont2: { value: 1 } };
  const g = new T.Group(), tete = new T.Group(), corps = new T.Group(), dans = new T.Group(); g.add(corps, tete); tete.position.copy(PIVOT); tete.rotation.order = 'YXZ'; dans.position.copy(PIVOT).negate(); tete.add(dans);
  const ajoute = (m, v, f, plus = {}) => { const id = 'adem' + cle++; m.customProgramCacheKey = () => id; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, plus); v(s); f(s); }; return m; };
  const ombre = (m, parent, prof) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (prof) m.customDepthMaterial = ajoute(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), (s) => prof(s, true), () => {}); parent.add(m); return m; };
  const TETE_FS = 'uniform vec3 uCle,uCleC,uCont;uniform float uCont2;varying vec3 vO;\n' + BRUIT;
  const contour = 'float cF=pow(1.-saturate(dot(nonPerturbedNormal,normalize(vViewPosition))),2.6);', sens = '(.18+.82*smoothstep(-.25,.7,abs(normal.x)*.75+normal.y*.5))';

  /* peau */
  const vPeau = (s, prof) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VISAGE}attribute vec4 aC;varying vec4 vC;varying vec3 vO;`)
    .replace('#include <beginnormal_vertex>', 'mat3 mT=tourne(uTete*poidsTete(position.y));vec3 objectNormal=mT*normal;')
    .replace('#include <begin_vertex>', `vC=aC;vO=position;${prof === true ? 'mat3 mT=tourne(uTete*poidsTete(position.y));' : ''}vec3 transformed=mT*(mimique(position)-uPivot)+uPivot;`); };
  const peau = ombre(new T.Mesh(lire(man, buf, 'peau'), ajoute(new T.MeshPhysicalMaterial({ roughness: .50, clearcoat: .14, clearcoatRoughness: .40, sheen: .3, sheenRoughness: .5, sheenColor: new T.Color('#ff9f7a') }), vPeau, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vC;${TETE_FS}`)
      .replace('#include <color_fragment>', 'vec3 pe=vC.rgb*vC.rgb;float gr=n3(vO*7.)*.6+n3(vO*17.)*.4;pe*=.90+.20*gr;pe=mix(pe,pe*vec3(1.10,.86,.80),smoothstep(.45,.75,n3(vO*5.+3.))*.45);pe*=.965+.07*n3(vO*85.);diffuseColor.rgb=pe;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor+=.16*(n3(vO*30.)-.5);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bosse(normal,n3(vO*48.)*.5+n3(vO*20.)*.9,.0022);')
      .replace('#include <aomap_fragment>', `float ao=vC.a;vec3 aoc=mix(vec3(.30,.085,.05)*.75,vec3(1.),smoothstep(0.,1.,ao));reflectedLight.indirectDiffuse*=aoc;reflectedLight.directDiffuse*=mix(vec3(1.),aoc,.5);reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directSpecular*=ao;
 float nl=dot(normal,normalize((viewMatrix*vec4(uCle,0.)).xyz));reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.20,.055,.025)*exp(-pow((nl-.05)/.34,2.))*uCleC*ao;
 ${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*ao*${sens}*.42;`);
  })), corps, vPeau);

  /* dents */
  const dents = new T.Mesh(lire(man, buf, 'dents'), ajoute(new T.MeshPhysicalMaterial({ roughness: .28, clearcoat: .6, clearcoatRoughness: .2 }), (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VISAGE}attribute vec4 aC;varying float vA;`).replace('#include <beginnormal_vertex>', 'mat3 mT=tourne(uTete);vec3 objectNormal=mT*normal;').replace('#include <begin_vertex>', 'vA=aC.a;vec3 transformed=mT*(mimique(position)-uPivot)+uPivot;'); }, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(.42,.20,.13),vec3(.86,.80,.66),smoothstep(.1,.8,vA));').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vA;reflectedLight.directDiffuse*=vA;reflectedLight.indirectSpecular*=vA*.6;'); })); dents.frustumCulled = false; corps.add(dents);

  /* cheveux et sourcils : pâte sombre striée dans le sens de la mèche */
  const inertie = 'float k=aM.x*aM.x;transformed+=k*(uInertie*(.7+.6*aM.y)+vec3(sin(uT*1.3+aM.y*40.)*.006,cos(uT*1.7+aM.y*31.)*.005,0.));';
  const cheveu = (m, brins) => ajoute(m, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uInertie;uniform float uT;varying vec3 vO;${brins ? 'attribute vec3 aM;varying vec3 vM;' : 'attribute vec4 aC;varying float vA;'}`).replace('#include <begin_vertex>', brins ? `vM=aM;vO=position;vec3 transformed=position;${inertie}` : 'vA=aC.a;vO=position;vec3 transformed=position;');
  }, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${brins ? 'varying vec3 vM;' : 'varying float vA;'}${TETE_FS}`)
      .replace('#include <color_fragment>', brins ? 'float pr=smoothstep(.02,.42,vM.x);diffuseColor.rgb=mix(vec3(.012,.010,.011),mix(vec3(.030,.023,.022),vec3(.052,.036,.030),vM.y),pr)*(.8+.4*n3(vO*9.));' : 'diffuseColor.rgb=vec3(.024,.019,.019)*(.7+.6*n3(vO*30.));')
      .replace('#include <normal_fragment_maps>', brins ? '#include <normal_fragment_maps>\nnormal=bosse(normal,(sin(vM.z*5.+vM.x*3.+vM.y*9.)*.5+sin(vM.z*11.+vM.y*40.)*.3)+n3(vO*60.)*.2,.0030);' : '#include <normal_fragment_maps>\nnormal=bosse(normal,n3(vO*vec3(38.,16.,38.)),.010);')
      .replace('#include <aomap_fragment>', `float oc=${brins ? 'mix(.16,1.,pr)' : 'vA'};reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc*oc*.8;reflectedLight.directSpecular*=oc;${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*oc*${sens}*.10;`);
  });
  const mPate = { roughness: .56, envMapIntensity: .9 };
  const boucles = ombre(new T.Mesh(meches(man, buf, 7), cheveu(new T.MeshStandardMaterial(mPate), true)), dans), calotte = ombre(new T.Mesh(lire(man, buf, 'calotte'), cheveu(new T.MeshStandardMaterial({ ...mPate, roughness: .7 }), false)), dans);
  const gS = lire(man, buf, 'sourcils'), mS = cheveu(new T.MeshStandardMaterial({ ...mPate, roughness: .62 }), false), px = gS.attributes.position;
  const sourcils = [-1, 1].map((s) => { const id = [], src = gS.index.array; for (let i = 0; i < src.length; i += 3) if (px.getX(src[i]) * s > 0) id.push(src[i], src[i + 1], src[i + 2]); const q = gS.clone(); q.setIndex(id); return ombre(new T.Mesh(q, mS), dans); });

  /* yeux et paupières qui clignent (cachées derrière la peau quand l'œil est ouvert) */
  const [ox, oy, oz] = man.oeil, ro = man.ro, yeux = [], hauts = [], bas = [], vLoc = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=normalize(position);vP=normalize(mat3(modelMatrix)*position);'); };
  const mOeil = ajoute(new T.MeshPhysicalMaterial({ roughness: .20, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .9 }), vLoc, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vP;').replace('#include <color_fragment>', `float a=acos(clamp(vO.z,-1.,1.)),th=atan(vO.y,vO.x);vec3 bl=mix(vec3(.74,.78,.80),vec3(.62,.42,.38),smoothstep(.75,1.25,a));
 float fi=.5+.5*sin(th*34.+sin(th*9.)*2.);vec3 ir=mix(vec3(.020,.010,.007),vec3(.058,.027,.015),smoothstep(.18,.38,a)*(.4+.6*fi));ir=mix(ir,vec3(.016,.010,.009),smoothstep(.37,.45,a));ir+=vec3(.060,.028,.012)*smoothstep(.1,-.9,vO.y/max(.001,sin(a)))*smoothstep(.18,.28,a)*smoothstep(.44,.34,a);
 vec3 oc=mix(ir,bl,smoothstep(.435,.475,a));oc=mix(vec3(.004),oc,smoothstep(.165,.20,a));diffuseColor.rgb=oc;`)
      .replace('#include <aomap_fragment>', 'float omb=mix(1.,.34,smoothstep(.20,.72,vP.y))*mix(1.,.6,smoothstep(.45,.95,abs(vP.x)));reflectedLight.indirectDiffuse*=omb;reflectedLight.directDiffuse*=omb;reflectedLight.indirectSpecular*=omb;'); });
  const gOeil = new T.SphereGeometry(ro, 48, 32).rotateX(Math.PI / 2), mPaup = new T.MeshPhysicalMaterial({ color: new T.Color(.44, .195, .125), roughness: .52, side: 2 }), gP = new T.SphereGeometry(ro + .012, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const s of [-1, 1]) { const o = new T.Group(); o.position.set(s * ox, oy, oz); dans.add(o); const e = new T.Mesh(gOeil, mOeil); e.receiveShadow = true; o.add(e); yeux.push(e); const h = new T.Mesh(gP, mPaup), b = new T.Mesh(gP, mPaup); o.add(h, b); hauts.push(h); bas.push(b); }

  /* t-shirt en coton lourd */
  const vTee = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;uniform float uSouffle2;varying float vA;varying vec3 vO;').replace('#include <begin_vertex>', 'vA=aC.a;vO=position;vec3 transformed=position+vec3(0.,.4,1.)*uSouffle2*.020*smoothstep(-2.3,-3.2,position.y);'); };
  const tee = ombre(new T.Mesh(lire(man, buf, 'tee'), ajoute(new T.MeshStandardMaterial({ roughness: .86, envMapIntensity: .8 }), vTee, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vA;${TETE_FS}`)
      .replace('#include <color_fragment>', 'float us=n3(vO*2.6)*.6+n3(vO*7.)*.4;diffuseColor.rgb=mix(vec3(.018,.020,.022),vec3(.036,.040,.042),smoothstep(.35,.75,us));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float R=length(vec2(vO.x,(vO.z+.2)*1.02)),yc=-2.10-.17*smoothstep(-.7,.5,vO.z),ct=smoothstep(.066,.05,length(vec2((R-.468)*.9,(vO.y-yc)*.6)));float cote=sin(atan(vO.x,vO.z+.2)*150.)*.5*ct;normal=bosse(normal,n3(vO*150.)*.35+n3(vO*30.)*.5+cote,.0075);}')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=vA;reflectedLight.directDiffuse*=mix(1.,vA,.5);reflectedLight.indirectSpecular*=vA*vA*.7;${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*vA*${sens}*.12;`);
  })), corps, vTee);

  /* autocollants : une seule texture, chacun peut se coller et se décoller */
  const D = man.pieces.stickers, liste = D.liste, NS = liste.length, COL = 4, lig = Math.ceil(NS / COL), gd = new T.BufferGeometry(), uv = new Float32Array(buf.slice(D.uv, D.uv + D.n * 8)), aS = new Float32Array(D.n * 4), aN = new Float32Array(D.n * 3);
  liste.forEach((s, i) => { for (let v = s.v0; v < s.v0 + s.nv; v++) { uv[v * 2] = ((i % COL) + uv[v * 2]) / COL; uv[v * 2 + 1] = 1 - (Math.floor(i / COL) + 1 - uv[v * 2 + 1]) / lig; aS.set([...s.c, i], v * 4); aN.set(s.n, v * 3); } });
  gd.setAttribute('position', new T.BufferAttribute(new Float32Array(buf.slice(D.p, D.p + D.n * 12)), 3)); gd.setAttribute('normal', new T.BufferAttribute(new Float32Array(buf.slice(D.nr, D.nr + D.n * 12)), 3)); gd.setAttribute('uv', new T.BufferAttribute(uv, 2)); gd.setAttribute('aS', new T.BufferAttribute(aS, 4)); gd.setAttribute('aN', new T.BufferAttribute(aN, 3)); gd.setIndex(new T.BufferAttribute(new Uint16Array(buf.slice(D.i, D.i + D.ni * 2)), 1));
  await document.fonts?.load('800 60px "Inter Tight"').catch(() => {});
  const atlas = new T.CanvasTexture(dessinerAtlas(liste, COL)), colle = new Float32Array(NS).fill(1); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 8;
  const deco = new T.Mesh(gd, ajoute(new T.MeshPhysicalMaterial({ map: atlas, transparent: true, alphaTest: .35, roughness: .46, clearcoat: .35, clearcoatRoughness: .3, side: 2 }), (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VISAGE}attribute vec4 aS;attribute vec3 aN;uniform float uColle[${NS}];`).replace('#include <beginnormal_vertex>', 'mat3 mT=tourne(uTete);vec3 objectNormal=mT*normal;')
      .replace('#include <begin_vertex>', `float k=uColle[int(aS.w+.5)];vec3 q=position-aS.xyz;float e=1.-clamp(k,0.,1.),an=e*2.4;q=q*cos(an)+cross(aN,q)*sin(an)+aN*dot(aN,q)*(1.-cos(an));q*=mix(1.9,1.,clamp(k,0.,1.))*step(.002,k)*max(k,1.);vec3 transformed=mT*(mimique(aS.xyz+q)+aN*e*1.3-uPivot)+uPivot;`);
  }, () => {}, { uColle: { value: colle } })); deco.frustumCulled = false; deco.renderOrder = 2; deco.receiveShadow = true; corps.add(deco);

  /* ----- animation ----- */
  const E = { rx: 0, ry: 0, rz: 0, gx: 0, gy: 0, sour: 0, sc: 0 }, vit = new T.Vector3(), av = new T.Vector3(), der = new T.Vector3(), res = new T.Vector3(), resV = new T.Vector3(); let prochain = 2, clin = -1, dbl = false, premier = true;
  /* o : regard {x,y} de -1 à 1, tete (part du regard suivie), sourire 0→1, sourcil −1→1, lacet (rotation globale déjà appliquée, pour l'inertie), vy (vitesse de défilement) */
  function maj(t, dt, o) {
    const a = 1 - Math.exp(-dt * 4.5), b = 1 - Math.exp(-dt * 11), rg = o.regard;
    E.ry = mix(E.ry, rg.x * .50 * o.tete + (o.ry || 0), a); E.rx = mix(E.rx, rg.y * .24 * o.tete + (o.rx || 0) + Math.sin(t * .9) * .008, a); E.rz = mix(E.rz, -rg.x * .06 * o.tete + (o.rz || 0) + Math.sin(t * .6) * .010, a);
    U.uTete.value.set(E.rx, E.ry, E.rz); tete.rotation.set(E.rx, E.ry, E.rz);
    E.gx = mix(E.gx, borne(rg.x * .55 + (o.gx || 0), -.6, .6), b); E.gy = mix(E.gy, borne(rg.y * .32 + (o.gy || 0), -.3, .32), b); yeux.forEach((e, i) => e.rotation.set(E.gy, E.gx + (i ? -.04 : .04), 0));
    if (t > prochain) { clin = 0; prochain = t + (dbl ? .28 : 2.2 + Math.random() * 3.6); dbl = !dbl && Math.random() < .2; } let f = 0; if (clin >= 0) { clin += dt / .19; f = clin < 1 ? Math.sin(Math.PI * borne(clin)) : 0; if (clin >= 1) clin = -1; } f = Math.max(f, o.ferme || 0);
    E.sour = mix(E.sour, o.sourire ?? 0, a); E.sc = mix(E.sc, o.sourcil || 0, a); U.uSourire.value = E.sour;
    hauts.forEach((h) => { h.rotation.x = mix(-.62, .50, f); }); bas.forEach((h) => { h.rotation.x = Math.PI + mix(.66 - E.sour * .20, -.08, f); });
    sourcils.forEach((m, i) => { const s = i ? 1 : -1; m.position.y = E.sc * .055 - f * .015; m.rotation.z = s * .05 * Math.min(0, E.sc); });
    der.set(E.ry + (o.lacet || 0), E.rx, E.rz); if (premier) { av.copy(der); premier = false; } vit.subVectors(der, av).divideScalar(Math.max(dt, .001)); av.copy(der);
    const n = Math.min(4, Math.ceil(dt / .012)), h = Math.min(dt, .05) / n; for (let i = 0; i < n; i++) { resV.x += (-res.x * 130 - resV.x * 9 - vit.x * 3.2) * h; resV.y += (-res.y * 130 - resV.y * 9 + vit.y * 2 + (o.vy || 0) * 2.2) * h; res.addScaledVector(resV, h); } U.uInertie.value.set(borne(res.x, -.14, .14), borne(res.y, -.12, .12), 0);
    U.uT.value = t; U.uSouffle2.value = .5 + .5 * Math.sin(t * 1.15);
  }
  const L = { cle: new T.DirectionalLight('#fff0de', 2.7), contre: new T.DirectionalLight('#b9d0ff', 1.8) }; L.cle.position.copy(U.uCle.value).multiplyScalar(9); L.contre.position.set(6, 3.5, -5); L.cle.castShadow = true; L.cle.shadow.mapSize.set(1536, 1536); const sc = L.cle.shadow.camera; sc.left = -2.4; sc.right = 2.4; sc.top = 2.2; sc.bottom = -3.4; sc.near = 4; sc.far = 14; L.cle.shadow.bias = -.0006; L.cle.shadow.normalBias = .022; L.cle.shadow.radius = 5; g.add(L.cle, L.cle.target, L.contre, L.contre.target);
  return { g, tete, dans, U, maj, colle, stickers: liste, lumieres: L, man, boucles };
}
