/* Le personnage : maillage sculpté par outils/sculpter.mjs, habillé et animé ici. Aucun modèle ni photo importés. */
import * as T from 'three';
import { dessinerAtlas } from './autocollants.js';

const mix = (a, b, t) => a + (b - a) * t, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const PIVOT = new T.Vector3(0, -1.1, -.18);

/* Déformations partagées par la peau, les dents et les autocollants : la grimace devient sourire, puis la tête tourne et le cou suit */
const VISAGE = /* glsl */`
uniform vec3 uTete,uPivot; uniform float uSourire;
mat3 tourne(vec3 a){float cx=cos(a.x),sx=sin(a.x),cy=cos(a.y),sy=sin(a.y),cz=cos(a.z),sz=sin(a.z);
 mat3 X=mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx),Y=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy),Z=mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.);return Y*X*Z;}
vec3 mimique(vec3 p){float dx=p.x,dy=p.y+.63,av=smoothstep(.25,.6,p.z),w=exp(-pow(abs(dx)/.42,4.)-pow(abs(dy)/.22,4.))*av;
 vec2 j=vec2(abs(p.x)-.40,p.y+.27);float q=exp(-dot(j,j)/.030)*av;float c2=dx*dx/(1.+pow(abs(dx)/.28,4.));
 p.y+=uSourire*w*(1.35*c2-.004);p.x+=uSourire*w*dx*.13;p.z-=uSourire*w*c2*.5;p+=uSourire*q*vec3(sign(p.x)*.006,.020,.022);return p;}
float poidsTete(float y){return smoothstep(-1.75,-.90,y);}`;
/* contours nets peints sur la peau : mêmes formules que dans outils/sculpter.mjs */
const TRAITS = /* glsl */`
float arc_(vec2 p,float w,float h){float r=(w*w+h*h)/(2.*h);return length(vec2(p.x,p.y-(h-r)))-r;}
vec2 amande(vec3 o){vec2 e=vec2(abs(o.x)-.325,o.y),p=vec2(.9957*e.x+.0932*e.y,-.0932*e.x+.9957*e.y);return vec2(arc_(p,.190,.092),arc_(vec2(p.x,-p.y),.190,.070));}
float yLevre(float x){return -.628+.42*x*x+.045*x-.010*exp(-x*x/.0016)+.006*exp(-pow(abs(x)-.06,2.)/.0014);}
vec2 levre(vec3 o){float x=o.x,v=o.y-yLevre(x),hu=.074*pow(max(0.,1.-pow(x/.245,2.)),.75)*(1.-.20*exp(-x*x/.0011)),hl=.098*pow(max(0.,1.-pow(x/.225,2.)),.62);return vec2(v>0.?hu-v:hl+v,v);}`;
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
  const d = man.pieces.boucles, n1 = d.seg + 1, src = new Int16Array(buf, d.p, d.n * n1 * 3), P = [], N = [], A = [], TG = [], I = [], [a, b, t, u, w, c] = Array.from({ length: 6 }, () => new T.Vector3());
  const pt = (m, s, v) => { const o = (m * n1 + borne(s, 0, d.seg)) * 3; return v.set(src[o] / 12000, src[o + 1] / 12000, src[o + 2] / 12000); };
  for (let m = 0; m < d.n; m++) { u.set(.3, 1, .2); const o = P.length / 3, h = (m * .618) % 1;
    for (let s = 0; s <= d.seg; s++) { t.subVectors(pt(m, s + 1, a), pt(m, s - 1, b)).normalize(); u.addScaledVector(t, -u.dot(t)).normalize(); w.crossVectors(t, u); pt(m, s, c); const k = s / d.seg, r = d.e[m] * (Math.pow(Math.max(0, 1 - k ** 5), .5) * (1 - .28 * k)) * (.75 + .25 * Math.min(1, k * 6));
      for (let j = 0; j < COTES; j++) { const th = j / COTES * 6.2832, x = Math.cos(th), y = Math.sin(th); P.push(c.x + (u.x * x + w.x * y) * r, c.y + (u.y * x + w.y * y) * r, c.z + (u.z * x + w.z * y) * r); N.push(u.x * x + w.x * y, u.y * x + w.y * y, u.z * x + w.z * y); A.push(k, h, th); TG.push(t.x, t.y, t.z); }
      if (s) for (let j = 0; j < COTES; j++) { const e = o + (s - 1) * COTES, j2 = (j + 1) % COTES; I.push(e + j, e + j2, e + COTES + j, e + j2, e + COTES + j2, e + COTES + j); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(A, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(TG, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
}

/* Lumière de studio, dessinée en code */
export function studio(rendu) {
  const s = new T.Scene(); s.background = new T.Color('#23272a');
  const p = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  p('#fff0dc', 2.6, 5, 5, -5, 3, 6); p('#ffe9da', .9, 4, 4, 5, 0, 6); p('#c4d8ff', 2.6, 2, 7, 7, 1.5, -2.5); p('#ffffff', 1.3, 7, 3, 0, 7, 1); p('#a9c0ff', 1.6, 2, 7, -7, 1, -3.5); p('#7d8a92', .35, 9, 4, 0, -6, 4);
  const g = new T.PMREMGenerator(rendu), t = g.fromScene(s, .05).texture; g.dispose(); return t;
}

let cle = 0;
export async function creerAvatar(rendu, base = '') {
  const [man, buf] = await Promise.all([fetch(base + 'modele/adem.json').then((r) => r.json()), fetch(base + 'modele/adem.bin').then((r) => r.arrayBuffer())]);
  const U = { uTete: { value: new T.Vector3() }, uPivot: { value: PIVOT }, uSourire: { value: 0 }, uSouffle2: { value: 0 }, uT: { value: 0 }, uInertie: { value: new T.Vector3() }, uCle: { value: new T.Vector3(-.52, .52, .72).normalize() }, uCleC: { value: new T.Color('#fff') }, uCont: { value: new T.Color('#a9c6ff') }, uCont2: { value: 1 } };
  const g = new T.Group(), tete = new T.Group(), corps = new T.Group(), dans = new T.Group(); g.add(corps, tete); tete.position.copy(PIVOT); tete.rotation.order = 'YXZ'; dans.position.copy(PIVOT).negate(); tete.add(dans);
  const ajoute = (m, v, f, plus = {}) => { const id = 'adem' + cle++; m.customProgramCacheKey = () => id; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, plus); v(s); f(s); }; return m; };
  const ombre = (m, parent, prof) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (prof) m.customDepthMaterial = ajoute(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), (s) => prof(s, true), () => {}); parent.add(m); return m; };
  const TETE_FS = 'uniform float uSourire;uniform vec3 uCle,uCleC,uCont;uniform float uCont2;varying vec3 vO;\n' + BRUIT + TRAITS;
  const contour = 'float cF=pow(1.-saturate(dot(nonPerturbedNormal,normalize(vViewPosition))),2.6);', sens = '(.18+.82*smoothstep(-.25,.7,abs(normal.x)*.75+normal.y*.5))';

  /* peau */
  const vPeau = (s, prof) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VISAGE}attribute vec4 aC;varying vec4 vC;varying vec3 vO;`)
    .replace('#include <beginnormal_vertex>', 'mat3 mT=tourne(uTete*poidsTete(position.y));vec3 objectNormal=mT*normal;')
    .replace('#include <begin_vertex>', `vC=aC;vO=position;${prof === true ? 'mat3 mT=tourne(uTete*poidsTete(position.y));' : ''}vec3 transformed=mT*(mimique(position)-uPivot)+uPivot;`); };
  const peau = ombre(new T.Mesh(lire(man, buf, 'peau'), ajoute(new T.MeshPhysicalMaterial({ roughness: .52, clearcoat: .10, clearcoatRoughness: .38, sheen: .35, sheenRoughness: .55, sheenColor: new T.Color('#ffb091') }), vPeau, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vC;${TETE_FS}`)
      .replace('#include <color_fragment>', `vec3 pe=vC.rgb*vC.rgb;pe*=.965+.07*n3(vO*6.);pe=mix(pe,pe*vec3(1.05,.93,.90),smoothstep(.4,.75,n3(vO*4.+3.))*.35);
 float av=smoothstep(.35,.55,vO.z);
 {float ax=abs(vO.x),my=-.500-.10*smoothstep(.03,.27,ax);float mo=smoothstep(.050,.012,abs(vO.y-my))*smoothstep(.30,.22,ax)*smoothstep(-.02,.03,ax),bo=smoothstep(.035,.01,length(vec2(vO.x*.6,vO.y+.785)))*.5;pe=mix(pe,vec3(.10,.060,.045),saturate(mo*.42+bo*.40)*av*(.75+.5*n3(vO*vec3(120.,50.,120.))));}
 vec2 le=levre(vO);float lv=smoothstep(-.008,.010,le.x)*step(.3,vO.z)*smoothstep(.258,.243,abs(vO.x));vec3 lc=le.y>0.?vec3(.350,.140,.115):vec3(.470,.200,.165);pe=mix(pe,lc,lv*.92);
 pe*=1.-.78*smoothstep(.0085,.001,abs(le.y))*smoothstep(.258,.22,abs(vO.x))*av;pe*=1.-.25*smoothstep(.03,.0,length(vec2(abs(vO.x)-.257,le.y)))*av;
 vec2 am=amande(vO);float o2=max(am.x,am.y);float ci=smoothstep(.013,.005,am.x)*smoothstep(-.012,-.004,am.x)*smoothstep(.010,-.02,am.y)*step(.3,vO.z);pe=mix(pe,vec3(.030,.018,.015),ci*.85);
 pe=mix(pe,vec3(.50,.235,.185),smoothstep(.016,.004,am.y)*smoothstep(-.012,-.002,am.y)*smoothstep(.02,-.01,am.x)*step(.3,vO.z)*.6);pe*=1.-.26*smoothstep(.016,.0,abs(am.x-.045))*smoothstep(-.02,.05,vO.y)*smoothstep(.10,-.02,am.y)*av;
 pe=mix(pe,vec3(.16,.08,.06),.7*smoothstep(.013,.007,length(vO.xy-vec2(-.42,-.37)))*av);diffuseColor.rgb=pe;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor+.08*(n3(vO*30.)-.5),.34,lv);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bosse(normal,n3(vO*70.)*.6+n3(vO*26.)*.5+lv*n3(vO*vec3(90.,14.,30.))*1.2,.0010);')
      .replace('#include <aomap_fragment>', `float ao=vC.a;vec3 aoc=mix(vec3(.34,.13,.085)*.8,vec3(1.),smoothstep(0.,.95,ao));reflectedLight.indirectDiffuse*=aoc;reflectedLight.directDiffuse*=mix(vec3(1.),aoc,.4);reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directSpecular*=ao;
 float nl=dot(normal,normalize((viewMatrix*vec4(uCle,0.)).xyz));reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.22,.075,.04)*exp(-pow((nl-.05)/.36,2.))*uCleC*ao;
 ${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*ao*${sens}*.40;`);
  })), corps, vPeau);

  /* cheveux et sourcils : pâte sombre striée dans le sens de la mèche */
  const inertie = 'float k=aM.x*aM.x;transformed+=k*(uInertie*(.7+.6*aM.y)+vec3(sin(uT*1.3+aM.y*40.)*.006,cos(uT*1.7+aM.y*31.)*.005,0.));';
  const cheveu = (m, brins) => ajoute(m, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uInertie;uniform float uT;varying vec3 vO;${brins ? 'attribute vec3 aM,aT;varying vec3 vM,vTg;' : 'attribute vec4 aC;varying float vA;'}`).replace('#include <begin_vertex>', brins ? `vM=aM;vTg=normalize((modelViewMatrix*vec4(aT,0.)).xyz);vO=position;vec3 transformed=position;${inertie}` : 'vA=aC.a;vO=position;vec3 transformed=position;');
  }, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${brins ? 'varying vec3 vM,vTg;' : 'varying float vA;'}${TETE_FS}`)
      .replace('#include <color_fragment>', brins ? 'float pr=smoothstep(.02,.42,vM.x);diffuseColor.rgb=mix(vec3(.007,.005,.005),mix(vec3(.013,.009,.008),vec3(.028,.017,.013),vM.y),pr)*(.8+.4*n3(vO*9.));' : 'diffuseColor.rgb=vec3(.018,.012,.010)*(.7+.6*n3(vO*30.));')
      .replace('#include <normal_fragment_maps>', brins ? '#include <normal_fragment_maps>\nnormal=bosse(normal,(sin(vM.z*5.+vM.x*3.+vM.y*9.)*.5+sin(vM.z*11.+vM.y*40.)*.3)+n3(vO*60.)*.2,.0030);' : '#include <normal_fragment_maps>\nnormal=bosse(normal,n3(vO*vec3(38.,16.,38.)),.010);')
      .replace('#include <aomap_fragment>', `float oc=${brins ? 'mix(.16,1.,pr)' : 'vA'};reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc*oc*.8;reflectedLight.directSpecular*=oc;${brins ? 'vec3 V=normalize(vViewPosition),Lc=normalize((viewMatrix*vec4(uCle,0.)).xyz),Hh=normalize(Lc+V);float ht=dot(vTg,Hh),sp=pow(max(0.,1.-ht*ht),48.)*.13+pow(max(0.,1.-pow(ht+.14,2.)),12.)*.06;reflectedLight.directSpecular+=vec3(.55,.42,.34)*sp*uCleC*oc*saturate(dot(normal,Lc)+.35);' : ''}${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*oc*${sens}*.02;`);
  });
  const mPate = { roughness: .50, envMapIntensity: .42 };
  const boucles = ombre(new T.Mesh(meches(man, buf, 6), cheveu(new T.MeshStandardMaterial(mPate), true)), dans), calotte = ombre(new T.Mesh(lire(man, buf, 'calotte'), cheveu(new T.MeshStandardMaterial({ ...mPate, roughness: .7 }), false)), dans);
  const gS = lire(man, buf, 'sourcils'), mS = cheveu(new T.MeshStandardMaterial({ ...mPate, roughness: .62 }), false), px = gS.attributes.position;
  const sourcils = [-1, 1].map((s) => { const id = [], src = gS.index.array; for (let i = 0; i < src.length; i += 3) if (px.getX(src[i]) * s > 0) id.push(src[i], src[i + 1], src[i + 2]); const q = gS.clone(); q.setIndex(id); return ombre(new T.Mesh(q, mS), dans); });

  /* yeux et paupières qui clignent (cachées derrière la peau quand l'œil est ouvert) */
  const [ox, oy, oz] = man.oeil, ro = man.ro, yeux = [], hauts = [], bas = [], vLoc = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=normalize(position);vP=normalize(mat3(modelMatrix)*position);'); };
  const mOeil = ajoute(new T.MeshPhysicalMaterial({ roughness: .32, envMapIntensity: .35 }), vLoc, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vP;').replace('#include <color_fragment>', `float a=acos(clamp(vO.z,-1.,1.)),th=atan(vO.y,vO.x);vec3 bl=mix(vec3(.80,.79,.77),vec3(.60,.42,.37),smoothstep(.60,1.05,a));
 float fi=.5+.5*sin(th*40.+sin(th*9.)*2.);vec3 ir=mix(vec3(.016,.008,.005),vec3(.056,.025,.013),smoothstep(.18,.42,a)*(.45+.55*fi));ir+=vec3(.105,.046,.019)*smoothstep(.15,-.95,vO.y/max(.001,sin(a)))*smoothstep(.20,.32,a)*smoothstep(.50,.38,a);ir=mix(ir,vec3(.012,.007,.006),smoothstep(.42,.50,a));
 vec3 oc=mix(ir,bl,smoothstep(.48,.535,a));oc=mix(vec3(.003),oc,smoothstep(.19,.225,a));diffuseColor.rgb=oc;`)
      .replace('#include <aomap_fragment>', `float omb=mix(1.,.30,smoothstep(.10,.44,vP.y))*mix(1.,.62,smoothstep(.45,.9,abs(vP.x)));reflectedLight.indirectDiffuse*=omb;reflectedLight.directDiffuse*=omb;reflectedLight.indirectSpecular*=omb*omb;
 float e1=smoothstep(.095,.070,length(vP.xy-vec2(-.15,.15))),e2=smoothstep(.055,.030,length(vP.xy-vec2(.15,-.14)));reflectedLight.directSpecular+=vec3(1.6)*e1*step(0.,vP.z)+vec3(.35)*e2*step(0.,vP.z);`); });
  const gOeil = new T.SphereGeometry(ro, 48, 32).rotateX(Math.PI / 2), mPaup = new T.MeshPhysicalMaterial({ color: new T.Color(.44, .235, .150), roughness: .52, side: 2 }), gP = new T.SphereGeometry(ro + .010, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), mCil = new T.MeshStandardMaterial({ color: '#0b0706', roughness: .8 });
  /* cils : une virgule sombre qui suit la paupière du haut et s'étire vers l'extérieur */
  const cil = (s) => { const P = [], I = [], n = 34, w = .190, h = .092, r = (w * w + h * h) / (2 * h), R2 = ro + .030; for (let i = 0; i <= n; i++) { const t = i / n, X = mix(-.172, .192, t), Y = h - r + Math.sqrt(r * r - Math.min(X * X, r * r)), k = Math.sin(Math.PI * Math.min(1, .12 + t * .80)) ** .7 * (.6 + .7 * t), ex = .9957 * X - .0932 * Y, ey = .0932 * X + .9957 * Y, z = Math.sqrt(Math.max(.002, R2 * R2 - ex * ex - ey * ey)); const m = [s * ex, ey, z], q = .0095 * k; P.push(m[0], m[1] - q * .55, m[2] + .004, m[0] + s * .006 * t, m[1] + q * .55, m[2] + .006, m[0] + s * (.002 + .006 * t * t), m[1] + q * .7 + .003 * t * t, m[2] + .020 * k); if (i) { const b = i * 3, a = b - 3; for (const [u, v] of [[0, 2], [2, 1], [1, 0]]) I.push(a + u, a + v, b + u, a + v, b + v, b + u); } } const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); return new T.Mesh(G, mCil); };
  mCil.side = 2; const cils = [];
  for (const s of [-1, 1]) { const o = new T.Group(); o.position.set(s * ox, oy, oz); dans.add(o); const e = new T.Mesh(gOeil, mOeil); o.add(e); yeux.push(e); const h = new T.Mesh(gP, mPaup), b = new T.Mesh(gP, mPaup), c = cil(s); o.add(h, b, c); hauts.push(h); bas.push(b); cils.push(c); }

  /* écouteurs */
  { const mB = new T.MeshPhysicalMaterial({ color: '#f1efec', roughness: .22, clearcoat: 1, clearcoatRoughness: .08 }), mG = new T.MeshStandardMaterial({ color: '#8b8f94', roughness: .3, metalness: .8 }), [x, y, z] = man.pieces.stickers.oreille;
    for (const s of [-1, 1]) { const o = new T.Group(); o.position.set(s * (x + .012), y - .02, z - .01); const b = new T.Mesh(new T.SphereGeometry(.066, 24, 18), mB), t = new T.Mesh(new T.CapsuleGeometry(.027, .165, 8, 16), mB), c = new T.Mesh(new T.CylinderGeometry(.0235, .0235, .014, 16), mG); b.scale.set(.8, 1, 1.05); t.position.set(s * .032, -.112, .046); t.rotation.set(-.32, 0, s * .08); c.position.y = -.106; t.add(c); o.add(b, t); o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); dans.add(o); } }

  /* doudoune et fermeture éclair */
  const SOUF = 'position+vec3(0.,.35,1.)*uSouffle2*.020*smoothstep(-1.9,-2.9,position.y)', vVeste = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;uniform float uSouffle2;varying float vA;varying vec3 vO;').replace('#include <begin_vertex>', `vA=aC.a;vO=position;vec3 transformed=${SOUF};`); };
  const veste = ombre(new T.Mesh(lire(man, buf, 'doudoune'), ajoute(new T.MeshPhysicalMaterial({ color: '#131417', roughness: .50, clearcoat: .30, clearcoatRoughness: .36, sheen: .4, sheenRoughness: .45, sheenColor: new T.Color('#4a5462') }), vVeste, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vA;${TETE_FS}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 q=vO*vec3(5.,2.6,5.);float e=n3(q+n3(vO*4.)*1.6)*1.0+n3(vO*vec3(13.,6.5,13.))*.38;normal=bosse(normal,e,.030);}')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=vA;reflectedLight.directDiffuse*=mix(1.,vA,.5);reflectedLight.indirectSpecular*=vA*vA;${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*vA*${sens}*.20;`);
  })), corps, vVeste);
  { const Z = man.pieces.stickers.zip, n = Z.length / 3, m = new T.InstancedMesh(new T.BoxGeometry(.034, .013, .026), new T.MeshStandardMaterial({ color: '#50545a', roughness: .32, metalness: .9 }), n), M = new T.Matrix4(); for (let i = 0; i < n; i++) m.setMatrixAt(i, M.makeTranslation(Z[i * 3] - Math.sign(Z[i * 3]) * .012, Z[i * 3 + 1], Z[i * 3 + 2] + .012)); corps.add(m);
    const tir = new T.Mesh(new T.CapsuleGeometry(.022, .13, 6, 12), m.material), k = 20 * 3; tir.position.set(0, Z[k + 1] - .22, Z[k + 2] + .07); corps.add(tir); }

  /* autocollants : une seule texture, chacun peut se coller et se décoller */
  const D = man.pieces.stickers, liste = D.liste, NS = liste.length, COL = 4, lig = Math.ceil(NS / COL), gd = new T.BufferGeometry(), uv = new Float32Array(buf.slice(D.uv, D.uv + D.n * 8)), aS = new Float32Array(D.n * 4), aN = new Float32Array(D.n * 3);
  liste.forEach((s, i) => { for (let v = s.v0; v < s.v0 + s.nv; v++) { uv[v * 2] = ((i % COL) + uv[v * 2]) / COL; uv[v * 2 + 1] = 1 - (Math.floor(i / COL) + 1 - uv[v * 2 + 1]) / lig; aS.set([...s.c, i], v * 4); aN.set(s.n, v * 3); } });
  gd.setAttribute('position', new T.BufferAttribute(new Float32Array(buf.slice(D.p, D.p + D.n * 12)), 3)); gd.setAttribute('normal', new T.BufferAttribute(new Float32Array(buf.slice(D.nr, D.nr + D.n * 12)), 3)); gd.setAttribute('uv', new T.BufferAttribute(uv, 2)); gd.setAttribute('aS', new T.BufferAttribute(aS, 4)); gd.setAttribute('aN', new T.BufferAttribute(aN, 3)); gd.setIndex(new T.BufferAttribute(new Uint16Array(buf.slice(D.i, D.i + D.ni * 2)), 1));
  await document.fonts?.load('800 60px "Inter Tight"').catch(() => {});
  const atlas = new T.CanvasTexture(dessinerAtlas(liste, COL)), colle = new Float32Array(NS).fill(1); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 8;
  const deco = new T.Mesh(gd, ajoute(new T.MeshPhysicalMaterial({ map: atlas, transparent: true, alphaTest: .35, roughness: .46, clearcoat: .35, clearcoatRoughness: .3, side: 2 }), (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aS;attribute vec3 aN;uniform float uColle[${NS}],uSouffle2;`)
      .replace('#include <begin_vertex>', `float k=uColle[int(aS.w+.5)];vec3 q=position-aS.xyz;float e=1.-clamp(k,0.,1.),an=e*2.4;q=q*cos(an)+cross(aN,q)*sin(an)+aN*dot(aN,q)*(1.-cos(an));q*=mix(1.9,1.,clamp(k,0.,1.))*step(.002,k)*max(k,1.);vec3 transformed=aS.xyz+q+aN*e*1.3+vec3(0.,.35,1.)*uSouffle2*.020*smoothstep(-1.9,-2.9,aS.y);`);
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
    const pl = borne(f + Math.max(0, E.gy) * .55 - Math.max(0, E.sc) * .06); hauts.forEach((h) => { h.rotation.x = mix(-.56, .36, pl); }); cils.forEach((h) => { h.rotation.x = mix(0, .72, pl); }); bas.forEach((h) => { h.rotation.x = Math.PI + mix(.52 - E.sour * .16, -.02, f); });
    sourcils.forEach((m, i) => { const s = i ? 1 : -1; m.position.y = E.sc * .045 - f * .012; m.rotation.z = s * .05 * Math.min(0, E.sc); });
    der.set(E.ry + (o.lacet || 0), E.rx, E.rz); if (premier) { av.copy(der); premier = false; } vit.subVectors(der, av).divideScalar(Math.max(dt, .001)); av.copy(der);
    const n = Math.min(4, Math.ceil(dt / .012)), h = Math.min(dt, .05) / n; for (let i = 0; i < n; i++) { resV.x += (-res.x * 130 - resV.x * 9 - vit.x * 3.2) * h; resV.y += (-res.y * 130 - resV.y * 9 + vit.y * 2 + (o.vy || 0) * 2.2) * h; res.addScaledVector(resV, h); } U.uInertie.value.set(borne(res.x, -.14, .14), borne(res.y, -.12, .12), 0);
    U.uT.value = t; U.uSouffle2.value = .5 + .5 * Math.sin(t * 1.15);
  }
  const L = { cle: new T.DirectionalLight('#fff0de', 2.7), contre: new T.DirectionalLight('#b9d0ff', 1.8) }; L.cle.position.copy(U.uCle.value).multiplyScalar(9); L.contre.position.set(6, 3.5, -5); L.cle.castShadow = true; L.cle.shadow.mapSize.set(1536, 1536); const sc = L.cle.shadow.camera; sc.left = -2.4; sc.right = 2.4; sc.top = 2.4; sc.bottom = -3.2; sc.near = 4; sc.far = 14; L.cle.shadow.bias = -.0006; L.cle.shadow.normalBias = .022; L.cle.shadow.radius = 14; L.cle.shadow.intensity = .42; boucles.receiveShadow = false; g.add(L.cle, L.cle.target, L.contre, L.contre.target);
  return { g, tete, dans, U, maj, colle, stickers: liste, lumieres: L, man, boucles };
}
