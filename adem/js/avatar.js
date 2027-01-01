/* Le personnage : maillage sculpté par outils/sculpter.mjs, habillé et animé ici. Aucun modèle ni photo importés. */
import * as T from 'three';
import { dessinerAtlas } from './autocollants.js';

const mix = (a, b, t) => a + (b - a) * t, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const PIVOT = new T.Vector3(0, -1.1, -.18);

/* Déformations partagées par la peau : la bouche se ferme ou s'ouvre en sourire, puis la tête tourne et le cou suit */
const VISAGE = /* glsl */`
uniform vec3 uTete,uPivot; uniform float uSourire;uniform vec2 uClin;
/* paupières : la peau se referme sur l'œil (uClin.x à gauche de l'écran, uClin.y à droite), la joue remonte au clin d'œil */
float zoneClin(vec3 p){return (p.x>0.?uClin.y:uClin.x)*smoothstep(.36,.19,length(vec2(abs(p.x)-.318,(p.y-.015)*1.12)))*step(.1,p.z);}
vec3 cligne(vec3 p){float w=zoneClin(p),x=abs(p.x)-.318,y=.004-1.35*x*x;vec3 j=p-vec3(.36,-.27,.6);p+=max(0.,uClin.y-uClin.x)*exp(-dot(j,j)/.045)*vec3(.0,.055,.035);p.y=mix(p.y,y+(p.y-y)*.10,w);
 float d2=x*x+p.y*p.y;p.z=mix(p.z,max(p.z,.475+sqrt(max(.0,.0830-d2))),w);return p;}
mat3 tourne(vec3 a){float cx=cos(a.x),sx=sin(a.x),cy=cos(a.y),sy=sin(a.y),cz=cos(a.z),sz=sin(a.z);
 mat3 X=mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx),Y=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy),Z=mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.);return Y*X*Z;}
vec3 mimique(vec3 p){float x2=min(p.x*p.x,.16),yh=-.560+.50*x2,yb=-.700+1.85*x2,m=(yh+yb)*.5,H=max(0.,yh-yb)*.5,v=p.y-m,e=abs(v),av=smoothstep(.12,.40,p.z),f=1.-uSourire;
 float w=exp(-pow(abs(p.x)/.50,4.)-pow(abs(v)/.26,4.))*av;
 p.y-=sign(v)*f*.96*min(e,H)*exp(-pow(max(0.,e-H)/.13,2.))*av;p.y-=f*w*.62*x2;p.x*=1.-f*w*.16;
 vec2 j=vec2(abs(p.x)-.42,p.y+.30);p+=(uSourire-.8)*exp(-dot(j,j)/.040)*av*vec3(sign(p.x)*.02,.05,.03);return uClin.x+uClin.y>.001?cligne(p):p;}
float poidsTete(float y){return smoothstep(-1.75,-.90,y);}`;
/* teint : multiplie la couleur de la peau (rouge, vert, bleu). Plus bas = plus bronzé ; 1, 1, 1 = peau claire */
const TEINT = [.68, .64, .54];

/* contours nets peints sur la peau : mêmes formules que dans outils/sculpter.mjs */
const TRAITS = /* glsl */`
float arc_(vec2 p,float w,float h){float r=(w*w+h*h)/(2.*h);return length(vec2(p.x,p.y-(h-r)))-r;}
vec2 amande(vec3 o){vec2 e=vec2(abs(o.x)-.318,o.y),p=vec2(.998*e.x+.06*e.y,-.06*e.x+.998*e.y);return vec2(arc_(p,.198,.132),arc_(vec2(p.x,-p.y),.198,.090));}
float bouche(vec2 p){return max((p.y+.560-.50*p.x*p.x)/sqrt(1.+p.x*p.x),(-.700+1.85*p.x*p.x-p.y)/sqrt(1.+13.7*p.x*p.x));}`;
const BRUIT = /* glsl */`float h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bosse(vec3 n,float e,float k){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-k*sign(d)*(dFdx(e)*r1+dFdy(e)*r2));}`;

function lire(man, buf, nom) {
  const d = man.pieces[nom], g = new T.BufferGeometry(), q = new Uint16Array(buf, d.p, d.n * 4), pos = new Float32Array(d.n * 3), n4 = new Int8Array(buf, d.nr, d.n * 4), n3 = new Int8Array(d.n * 3);
  for (let i = 0; i < d.n; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = d.lo[k] + q[i * 4 + k] / 65535 * (d.hi[k] - d.lo[k]); n3[i * 3 + k] = n4[i * 4 + k]; }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(n3, 3, true)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(buf, d.c, d.n * 4), 4, true));
  g.setIndex(new T.BufferAttribute(d.u32 ? new Uint32Array(buf, d.i, d.ni) : new Uint16Array(buf, d.i, d.ni), 1)); g.computeBoundingSphere(); return g;
}
/* Mèches : un ruban épais et strié le long de chaque ligne, réunis dans un seul maillage */
function meches(man, buf, COTES, PAS) {
  const d = man.pieces.boucles, n1 = d.seg + 1, src = new Int16Array(buf, d.p, d.n * n1 * 3), nr = new Int8Array(buf, d.nr, d.n * n1 * 4), P = [], N = [], A = [], TG = [], I = [], [a, b, t, u, w, c, e] = Array.from({ length: 7 }, () => new T.Vector3());
  const id = (m, s) => m * n1 + borne(s, 0, d.seg), pt = (m, s, v) => { const o = id(m, s) * 3; return v.set(src[o] / 12000, src[o + 1] / 12000, src[o + 2] / 12000); };
  for (let m = 0; m < d.n; m++) { const o = P.length / 3, h = (m * .618) % 1;
    for (let s = 0; s <= d.seg; s += PAS) { t.subVectors(pt(m, s + PAS, a), pt(m, s - PAS, b)).normalize(); const q = id(m, s) * 4; u.set(nr[q], nr[q + 1], nr[q + 2]).normalize().addScaledVector(t, -u.dot(t)).normalize(); w.crossVectors(t, u); pt(m, s, c);
      const k = s / d.seg, L = d.e[m] * (.62 + .38 * Math.min(1, k * 3)) * Math.max(0, 1 - k ** 1.9) ** 1.05, H = L * mix(.62, .85, k), oc = nr[q + 3] / 127;
      for (let j = 0; j < COTES; j++) { const th = j / COTES * 6.2832, x = Math.cos(th), y = Math.sin(th), g = 1 + .075 * Math.cos(th * 5 + h * 20 + k * 2); P.push(c.x + (w.x * x * L + u.x * y * H) * g, c.y + (w.y * x * L + u.y * y * H) * g, c.z + (w.z * x * L + u.z * y * H) * g); e.copy(w).multiplyScalar(x * .8).addScaledVector(u, y).normalize(); N.push(e.x, e.y, e.z); A.push(k, h, th, oc * (.55 + .45 * (y * .5 + .5))); TG.push(t.x, t.y, t.z); }
      if (s) for (let j = 0; j < COTES; j++) { const e0 = o + (s / PAS - 1) * COTES, j2 = (j + 1) % COTES; I.push(e0 + j, e0 + COTES + j, e0 + j2, e0 + j2, e0 + COTES + j, e0 + COTES + j2); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(A, 4)); g.setAttribute('aT', new T.Float32BufferAttribute(TG, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
}

/* Lumière de studio, dessinée en code */
export function studio(rendu) {
  const s = new T.Scene(); s.background = new T.Color('#4a4c52');
  const p = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  p('#fff3e4', 3.2, 6, 6, -5, 3.5, 6); p('#ffe8da', 1.5, 5, 6, 6, .5, 5.5); p('#cfdcff', 3.0, 2.4, 8, 7, 1.5, -2.5); p('#ffffff', 1.9, 8, 4, 0, 7, 1); p('#b4c6ff', 2.2, 2.4, 8, -7, 1, -3.5); p('#b8a69c', .55, 9, 4, 0, -6, 4);
  const g = new T.PMREMGenerator(rendu), t = g.fromScene(s, .05).texture; g.dispose(); return t;
}

let cle = 0;
/* remet en place les nombres rangés par ranger(), dans outils/sculpter.mjs */
function demeler(man, buf) {
  for (const { range = [] } of Object.values(man.pieces)) for (const [o, lg, nc, sz] of range) {
    const s = new Uint8Array(buf.slice(o, o + lg * sz)), T2 = sz === 1 ? Uint8Array : sz === 2 ? Uint16Array : Uint32Array, t = new T2(buf, o, lg), n = lg / nc;
    for (let j = 0, k = 0; j < nc; j++, k += n * sz) { let a = 0; for (let i = 0; i < n; i++) { let d = s[k + i]; for (let b = 1; b < sz; b++) d += s[k + b * n + i] * 256 ** b; t[i * nc + j] = a = (a + d) % 256 ** sz; } }
  }
  return buf;
}
export async function creerAvatar(rendu, base = '', leger = false) {
  const nom = base + 'modele/adem' + (leger ? '-leger' : ''), lit = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r; });
  const [man, buf] = await Promise.all([lit(nom + '.json').then((r) => r.json()), lit(nom + '.bin').then((r) => r.arrayBuffer()).then((b) => { const t = new Uint8Array(b, 0, 2); return t[0] === 31 && t[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; })]); demeler(man, buf);
  const U = { uTete: { value: new T.Vector3() }, uPivot: { value: PIVOT }, uSourire: { value: 0 }, uClin: { value: new T.Vector2() }, uSouffle2: { value: 0 }, uT: { value: 0 }, uInertie: { value: new T.Vector3() }, uCle: { value: new T.Vector3(-.52, .52, .72).normalize() }, uCleC: { value: new T.Color('#fff') }, uCont: { value: new T.Color('#a9c6ff') }, uCont2: { value: 1 } };
  const g = new T.Group(), tete = new T.Group(), corps = new T.Group(), dans = new T.Group(); g.add(corps, tete); tete.position.copy(PIVOT); tete.rotation.order = 'YXZ'; dans.position.copy(PIVOT).negate(); tete.add(dans);
  const ajoute = (m, v, f, plus = {}) => { const id = 'adem' + cle++; m.customProgramCacheKey = () => id; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, plus); v(s); f(s); }; return m; };
  const ombre = (m, parent, prof) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (prof) m.customDepthMaterial = ajoute(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), (s) => prof(s, true), () => {}); parent.add(m); return m; };
  const TETE_FS = 'uniform float uSourire;uniform vec3 uCle,uCleC,uCont;uniform float uCont2;varying vec3 vO;\n' + BRUIT + TRAITS;
  const contour = 'float cF=pow(1.-saturate(dot(nonPerturbedNormal,normalize(vViewPosition))),2.6);', sens = '(.18+.82*smoothstep(-.25,.7,abs(normal.x)*.75+normal.y*.5))';

  /* peau */
  const vPeau = (s, prof) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VISAGE}attribute vec4 aC;varying vec4 vC;varying vec3 vO;`)
    .replace('#include <beginnormal_vertex>', 'mat3 mT=tourne(uTete*poidsTete(position.y));vec3 objectNormal=mT*normalize(mix(normal,vec3((position.x-sign(position.x)*.318)*1.6,position.y*1.6+.12,.27)/.27,zoneClin(position)*.85));')
    .replace('#include <begin_vertex>', `vC=aC;vO=position;${prof === true ? 'mat3 mT=tourne(uTete*poidsTete(position.y));' : ''}vec3 transformed=mT*(mimique(position)-uPivot)+uPivot;`); };
  const peau = ombre(new T.Mesh(lire(man, buf, 'peau'), ajoute(new T.MeshPhysicalMaterial({ roughness: .50, clearcoat: .12, clearcoatRoughness: .42, sheen: .45, sheenRoughness: .5, sheenColor: new T.Color('#e0a078') }), vPeau, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vC;${TETE_FS}`)
      .replace('#include <color_fragment>', `vec3 pe=vC.rgb*vC.rgb;pe*=.985+.03*n3(vO*5.);pe*=vec3(${TEINT.map((v) => v.toFixed(3))});float av=smoothstep(.30,.50,vO.z);
 float bo=vO.y>-1.&&vO.y<-.2?bouche(vO.xy):1.,le=exp(-pow((bo-.022)/.026,2.))*av*(vO.y<-.635+1.1*vO.x*vO.x?1.:.55)*smoothstep(.36,.24,abs(vO.x));pe=mix(pe,vec3(.64,.165,.125),le*.62);
 float cav=smoothstep(.002,-.008,bo)*av;pe=mix(pe,mix(vec3(.060,.007,.007),vec3(.40,.060,.050),smoothstep(.055,.0,vO.y-(-.700+1.85*vO.x*vO.x))),cav);
 vec2 am=amande(vO);float hz=step(.3,vO.z)*step(abs(vO.y),.3);float ci=smoothstep(.026,.014,am.x)*smoothstep(-.016,-.004,am.x)*smoothstep(.012,-.02,am.y)*hz;pe=mix(pe,vec3(.030,.014,.011),ci*.92);
 pe=mix(pe,vec3(.55,.20,.14),smoothstep(.022,.004,am.y)*smoothstep(-.014,-.002,am.y)*smoothstep(.02,-.01,am.x)*hz*.65);pe*=1.-.20*smoothstep(.022,.0,abs(am.x-.060))*smoothstep(.0,.08,vO.y)*smoothstep(.10,-.02,am.y)*av;diffuseColor.rgb=pe;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.36,le);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bosse(normal,n3(vO*80.)*.5,.0006);')
      .replace('#include <aomap_fragment>', `float ao=vC.a;vec3 aoc=mix(vec3(.50,.17,.11)*.8,vec3(1.),smoothstep(0.,.92,ao));reflectedLight.indirectDiffuse*=aoc;reflectedLight.directDiffuse*=mix(vec3(1.),aoc,.4);reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directSpecular*=ao;
 float nl=dot(normal,normalize((viewMatrix*vec4(uCle,0.)).xyz));reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.42,.15,.09)*exp(-pow((nl+.02)/.42,2.))*uCleC*ao*(1.-cav);reflectedLight.directDiffuse*=1.-cav*.55;reflectedLight.directSpecular*=1.-cav;reflectedLight.indirectSpecular*=1.-cav;
 ${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*ao*${sens}*.34;`);
  })), corps, vPeau);
  const mDents = new T.MeshPhysicalMaterial({ color: '#f6efe4', roughness: .28, clearcoat: .5, clearcoatRoughness: .2, vertexColors: false }), dents = new T.Mesh(lire(man, buf, 'dents'), ajoute(mDents, (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;varying float vA;varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aC.a;vO=position;'); }, (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;varying vec3 vO;').replace('#include <aomap_fragment>', 'float om=mix(.35,1.,vA)*mix(.55,1.,smoothstep(-.545,-.60,vO.y-.5*vO.x*vO.x));reflectedLight.directDiffuse*=om;reflectedLight.indirectDiffuse*=om*1.15;reflectedLight.indirectSpecular*=om*.6;'); })); dans.add(dents);

  /* cheveux et sourcils : pâte sombre striée dans le sens de la mèche */
  const inertie = 'float k=aM.x*aM.x;transformed+=k*(uInertie*(.7+.6*aM.y)+vec3(sin(uT*1.3+aM.y*40.)*.006,cos(uT*1.7+aM.y*31.)*.005,0.));';
  const cheveu = (m, brins) => ajoute(m, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uInertie;uniform float uT;varying vec3 vO;${brins ? 'attribute vec3 aT;attribute vec4 aM;varying vec4 vM;varying vec3 vTg;' : 'attribute vec4 aC;varying float vA;'}`).replace('#include <begin_vertex>', brins ? `vM=aM;vTg=normalize((modelViewMatrix*vec4(aT,0.)).xyz);vO=position;vec3 transformed=position;${inertie}` : 'vA=aC.a;vO=position;vec3 transformed=position;');
  }, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${brins ? 'varying vec4 vM;varying vec3 vTg;' : 'varying float vA;'}${TETE_FS}`)
      .replace('#include <color_fragment>', brins ? 'float br=n3(vec3(vM.z*4.5+vM.y*50.,vM.x*1.6,vM.y*31.)),pr=vM.w;diffuseColor.rgb=mix(vec3(.030,.0155,.0110),vec3(.082,.041,.027),saturate(vM.x*.55+.35*vM.y+.35*(br-.5)));' : 'diffuseColor.rgb=vec3(.034,.018,.013)*(.75+.5*n3(vO*vec3(90.,26.,60.)));')
      .replace('#include <normal_fragment_maps>', brins ? '#include <normal_fragment_maps>\n{vec3 lat=normalize(cross(vTg,normal));normal=normalize(normal+lat*(sin(vM.z*8.+vM.x*2.+vM.y*9.)*.16+(br-.5)*.85+(n3(vec3(vM.z*11.+vM.y*70.,vM.x*2.,3.))-.5)*.55));}' : '#include <normal_fragment_maps>\nnormal=bosse(normal,n3(vO*vec3(38.,16.,38.)),.010);')
      .replace('#include <aomap_fragment>', `float oc=${brins ? 'mix(.05,1.,pr)' : 'vA'};reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc*oc*.8;reflectedLight.directSpecular*=oc;${brins ? 'vec3 V=normalize(vViewPosition),Lc=normalize((viewMatrix*vec4(uCle,0.)).xyz),Hh=normalize(Lc+V);float ht=dot(vTg,Hh),sp=(pow(max(0.,1.-ht*ht),60.)*.17+pow(max(0.,1.-pow(ht+.16,2.)),14.)*.10)*(.45+1.1*br);reflectedLight.directSpecular+=vec3(.55,.42,.34)*sp*uCleC*oc*saturate(dot(normal,Lc)+.35);' : ''}${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*oc*${sens}*.035;`);
  });
  const mPate = { roughness: .46, envMapIntensity: .55 };
  const boucles = ombre(new T.Mesh(meches(man, buf, leger ? 8 : 11, leger ? 2 : 1), cheveu(new T.MeshStandardMaterial(mPate), true)), dans), calotte = ombre(new T.Mesh(lire(man, buf, 'calotte'), cheveu(new T.MeshStandardMaterial({ ...mPate, roughness: .7 }), false)), dans);
  const gS = lire(man, buf, 'sourcils'), mS = cheveu(new T.MeshStandardMaterial({ ...mPate, roughness: .62 }), false), px = gS.attributes.position;
  const sourcils = [-1, 1].map((s) => { const id = [], src = gS.index.array; for (let i = 0; i < src.length; i += 3) if (px.getX(src[i]) * s > 0) id.push(src[i], src[i + 1], src[i + 2]); const q = gS.clone(); q.setIndex(id); return ombre(new T.Mesh(q, mS), dans); });

  /* yeux et paupières qui clignent (cachées derrière la peau quand l'œil est ouvert) */
  const [ox, oy, oz] = man.oeil, ro = man.ro, yeux = [], hauts = [], bas = [], vLoc = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=normalize(position);vP=normalize(mat3(modelMatrix)*position);'); };
  const mOeil = ajoute(new T.MeshPhysicalMaterial({ roughness: .25, envMapIntensity: .30 }), vLoc, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vP;\n' + BRUIT).replace('#include <color_fragment>', `float a=acos(clamp(vO.z,-1.,1.)),th=atan(vO.y,vO.x);vec3 bl=mix(vec3(.93,.92,.90),vec3(.80,.62,.56),smoothstep(.70,1.15,a));
 float fi=n3(vec3(cos(th)*7.,sin(th)*7.,a*3.));vec3 ir=mix(vec3(.030,.010,.004),vec3(.120,.044,.013),smoothstep(.20,.44,a)*(.55+.45*fi));ir+=vec3(.125,.050,.012)*smoothstep(.25,-.9,vO.y/max(.001,sin(a)))*smoothstep(.20,.34,a);ir=mix(ir,vec3(.024,.009,.005),smoothstep(.425,.495,a));
 vec3 oc=mix(ir,bl,smoothstep(.492,.520,a));oc=mix(vec3(.004,.003,.003),oc,smoothstep(.235,.262,a));diffuseColor.rgb=oc;`)
      .replace('#include <aomap_fragment>', `float omb=mix(1.12,.50,smoothstep(.22,.58,vP.y))*mix(1.,.72,smoothstep(.45,.9,abs(vP.x)));reflectedLight.indirectDiffuse*=omb;reflectedLight.directDiffuse*=omb;reflectedLight.indirectSpecular*=omb*omb;
 float e1=smoothstep(.125,.095,length(vP.xy-vec2(.17,.21))),e2=smoothstep(.070,.040,length(vP.xy-vec2(-.17,-.19)));reflectedLight.directSpecular+=vec3(2.2)*e1*step(0.,vP.z)+vec3(.45)*e2*step(0.,vP.z);`); });
  const gOeil = new T.SphereGeometry(ro, 48, 32).rotateX(Math.PI / 2), mPaup = new T.MeshPhysicalMaterial({ color: new T.Color(.62 * TEINT[0], .30 * TEINT[1], .19 * TEINT[2]), roughness: .52, side: 2 }), gP = new T.SphereGeometry(ro + .010, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), mCil = new T.MeshStandardMaterial({ color: '#0b0706', roughness: .8 });
  /* cils : une virgule sombre qui suit la paupière du haut et s'étire vers l'extérieur */
  const cil = (s) => { const P = [], I = [], n = 34, w = .198, h = .132, r = (w * w + h * h) / (2 * h), R2 = ro + .036; for (let i = 0; i <= n; i++) { const t = i / n, X = mix(-.188, .203, t), Y = h - r + Math.sqrt(r * r - Math.min(X * X, r * r)), k = Math.sin(Math.PI * Math.min(1, .12 + t * .80)) ** .7 * (.6 + .7 * t), ex = .998 * X - .06 * Y, ey = .06 * X + .998 * Y, z = Math.sqrt(Math.max(.002, R2 * R2 - ex * ex - ey * ey)); const m = [s * ex, ey, z], q = .013 * k; P.push(m[0], m[1] - q * .55, m[2] + .004, m[0] + s * .006 * t, m[1] + q * .55, m[2] + .006, m[0] + s * (.002 + .006 * t * t), m[1] + q * .7 + .003 * t * t, m[2] + .020 * k); if (i) { const b = i * 3, a = b - 3; for (const [u, v] of [[0, 2], [2, 1], [1, 0]]) I.push(a + u, a + v, b + u, a + v, b + v, b + u); } } const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); return new T.Mesh(G, mCil); };
  mCil.side = 2; const cils = [];
  for (const s of [-1, 1]) { const o = new T.Group(); o.position.set(s * ox, oy, oz); dans.add(o); const e = new T.Mesh(gOeil, mOeil); o.add(e); yeux.push(e); const h = new T.Mesh(gP, mPaup), b = new T.Mesh(gP, mPaup), c = cil(s); o.add(h, b, c); hauts.push(h); bas.push(b); cils.push(c); }

  /* œil fermé : un trait épais, effilé vers le nez */
  const fermes = [-1, 1].map((s) => { const pt = Array.from({ length: 15 }, (_, i) => { const x = mix(-.205, .215, i / 14), y = .010 - 1.25 * x * x; return new T.Vector3(s * (ox + x), oy + y, oz + Math.sqrt(.0905 - x * x - y * y)); }), c = new T.CatmullRomCurve3(pt), n = 40, r = 8, G = new T.TubeGeometry(c, n, .0165, r), p = G.attributes.position, o = new T.Vector3(); for (let i = 0; i <= n; i++) { const t = i / n, k = Math.sin(Math.PI * Math.min(1, .08 + t * .80)) ** .8 * (.55 + .65 * t); c.getPointAt(t, o); for (let j = 0; j <= r; j++) { const q = i * (r + 1) + j; p.setXYZ(q, mix(o.x, p.getX(q), k), mix(o.y, p.getY(q), k), mix(o.z, p.getZ(q), k)); } } const m = new T.Mesh(G, mCil); m.visible = false; dans.add(m); return m; });

  /* hoodie molletonné, cordons et embouts */
  const SOUF = 'position+vec3(0.,.35,1.)*uSouffle2*.020*smoothstep(-1.9,-2.9,position.y)-vec3(0.,3.*smoothstep(-3.93,-4.03,position.y),0.)', vVeste = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;uniform float uSouffle2;varying float vA;varying vec3 vO;').replace('#include <begin_vertex>', `vA=aC.a;vO=position;vec3 transformed=${SOUF};`); };
  const habit = new T.Group(); corps.add(habit);
  const tissu = (coul) => ajoute(new T.MeshPhysicalMaterial({ color: coul, roughness: .88, sheen: 1, sheenRoughness: .42, sheenColor: new T.Color('#4b4d57'), envMapIntensity: .8 }), vVeste, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vA;${TETE_FS}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bosse(normal,n3(vO*vec3(95.,70.,95.))*.7+n3(vO*34.)*.3,.0040);')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=vA;reflectedLight.directDiffuse*=mix(1.,vA,.5);reflectedLight.indirectSpecular*=vA*vA;${contour}reflectedLight.directDiffuse+=uCont*uCont2*cF*vA*${sens}*.16;`);
  });
  ombre(new T.Mesh(lire(man, buf, 'hoodie'), tissu('#232328')), habit, vVeste); ombre(new T.Mesh(lire(man, buf, 'cordons'), tissu('#34343a')), habit, vVeste);
  { const m = new T.MeshStandardMaterial({ color: '#c9ccd2', roughness: .28, metalness: .95 }); man.pieces.cordons.bouts.forEach((b) => { const o = new T.Mesh(new T.CapsuleGeometry(.037, .085, 6, 16), m); o.position.set(b[0], b[1] - .03, b[2]); o.castShadow = true; habit.add(o); }); }

  /* autocollants : une seule texture, chacun peut se coller et se décoller */
  const D = man.pieces.stickers, liste = D.liste, NS = liste.length, COL = 4, lig = Math.ceil(NS / COL), gd = new T.BufferGeometry(), uv = new Float32Array(buf.slice(D.uv, D.uv + D.n * 8)), aS = new Float32Array(D.n * 4), aN = new Float32Array(D.n * 3);
  liste.forEach((s, i) => { for (let v = s.v0; v < s.v0 + s.nv; v++) { uv[v * 2] = ((i % COL) + uv[v * 2]) / COL; uv[v * 2 + 1] = 1 - (Math.floor(i / COL) + 1 - uv[v * 2 + 1]) / lig; aS.set([...s.c, i], v * 4); aN.set(s.n, v * 3); } });
  gd.setAttribute('position', new T.BufferAttribute(new Float32Array(buf.slice(D.p, D.p + D.n * 12)), 3)); gd.setAttribute('normal', new T.BufferAttribute(new Float32Array(buf.slice(D.nr, D.nr + D.n * 12)), 3)); gd.setAttribute('uv', new T.BufferAttribute(uv, 2)); gd.setAttribute('aS', new T.BufferAttribute(aS, 4)); gd.setAttribute('aN', new T.BufferAttribute(aN, 3)); gd.setIndex(new T.BufferAttribute(new Uint16Array(buf.slice(D.i, D.i + D.ni * 2)), 1));
  await document.fonts?.load('800 60px "Inter Tight"').catch(() => {});
  const atlas = new T.CanvasTexture(dessinerAtlas(liste, COL)), colle = new Float32Array(NS).fill(1); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 8;
  const deco = new T.Mesh(gd, ajoute(new T.MeshPhysicalMaterial({ map: atlas, transparent: true, alphaTest: .35, roughness: .46, clearcoat: .35, clearcoatRoughness: .3, side: 2 }), (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aS;attribute vec3 aN;uniform float uColle[${NS}],uSouffle2;`)
      .replace('#include <begin_vertex>', `float k=uColle[int(aS.w+.5)];vec3 q=position-aS.xyz;float e=1.-clamp(k,0.,1.),an=e*2.4;q=q*cos(an)+cross(aN,q)*sin(an)+aN*dot(aN,q)*(1.-cos(an));q*=mix(1.9,1.,clamp(k,0.,1.))*step(.002,k)*max(k,1.);vec3 transformed=aS.xyz+q+aN*(e*1.3)+vec3(0.,.35,1.)*uSouffle2*.020*smoothstep(-1.9,-2.9,aS.y);`);
  }, () => {}, { uColle: { value: colle } })); deco.frustumCulled = false; deco.renderOrder = 2; deco.receiveShadow = true; habit.add(deco);

  /* ----- animation ----- */
  const E = { rx: 0, ry: 0, rz: 0, gx: 0, gy: 0, sour: 0, sc: 0 }, vit = new T.Vector3(), av = new T.Vector3(), der = new T.Vector3(), res = new T.Vector3(), resV = new T.Vector3(); let prochain = 2, clin = -1, dbl = false, premier = true;
  /* o : clin (clin d'œil, 0→1), fixe (ne cligne plus), regard {x,y} de -1 à 1, tete (part du regard suivie), sourire 0→1, sourcil −1→1, lacet (rotation globale déjà appliquée, pour l'inertie), vy (vitesse de défilement) */
  function maj(t, dt, o) {
    const a = 1 - Math.exp(-dt * 4.5), b = 1 - Math.exp(-dt * 11), rg = o.regard;
    E.ry = mix(E.ry, rg.x * .50 * o.tete + (o.ry || 0), a); E.rx = mix(E.rx, rg.y * .24 * o.tete + (o.rx || 0) + Math.sin(t * .9) * .008, a); E.rz = mix(E.rz, -rg.x * .06 * o.tete + (o.rz || 0) + Math.sin(t * .6) * .010, a);
    U.uTete.value.set(E.rx, E.ry, E.rz); tete.rotation.set(E.rx, E.ry, E.rz);
    E.gx = mix(E.gx, borne(rg.x * .55 + (o.gx || 0), -.6, .6), b); E.gy = mix(E.gy, borne(rg.y * .32 + (o.gy || 0), -.3, .32), b); yeux.forEach((e, i) => e.rotation.set(E.gy, E.gx + (i ? -.04 : .04), 0));
    if (t > prochain) { clin = 0; prochain = t + (dbl ? .28 : 2.2 + Math.random() * 3.6); dbl = !dbl && Math.random() < .2; } let f = 0; if (clin >= 0) { clin += dt / .19; f = clin < 1 ? Math.sin(Math.PI * borne(clin)) : 0; if (clin >= 1) clin = -1; } f = o.fixe ? 0 : Math.max(f, o.ferme || 0); const cl = o.clin || 0, fs = [f, Math.max(f, cl)];
    E.sour = mix(E.sour, o.sourire ?? 0, a); E.sc = mix(E.sc, o.sourcil || 0, a); U.uSourire.value = E.sour; U.uClin.value.set(fs[0], fs[1]); fs.forEach((v, i) => { cils[i].visible = v < .45; fermes[i].visible = v > .8; });
    const pl = fs.map((v) => borne(v + Math.max(0, E.gy) * .55 - Math.max(0, E.sc) * .06)); hauts.forEach((h, i) => { h.rotation.x = mix(-.72, .36, pl[i]); }); cils.forEach((h, i) => { h.rotation.x = mix(0, .88, pl[i]); }); bas.forEach((h, i) => { h.rotation.x = Math.PI + mix(.50 - E.sour * .05, -.26, fs[i]); });
    sourcils.forEach((m, i) => { const s = i ? 1 : -1; m.position.y = E.sc * .045 - f * .012 + (i ? -.055 : .035) * cl; m.rotation.z = s * .05 * Math.min(0, E.sc) - (i ? .06 * cl : 0); });
    der.set(E.ry + (o.lacet || 0), E.rx, E.rz); if (premier) { av.copy(der); premier = false; } vit.subVectors(der, av).divideScalar(Math.max(dt, .001)); av.copy(der);
    const n = Math.min(4, Math.ceil(dt / .012)), h = Math.min(dt, .05) / n; for (let i = 0; i < n; i++) { resV.x += (-res.x * 130 - resV.x * 9 - vit.x * 3.2) * h; resV.y += (-res.y * 130 - resV.y * 9 + vit.y * 2 + (o.vy || 0) * 2.2) * h; res.addScaledVector(resV, h); } U.uInertie.value.set(borne(res.x, -.14, .14), borne(res.y, -.12, .12), 0);
    U.uT.value = t; U.uSouffle2.value = .5 + .5 * Math.sin(t * 1.15);
  }
  const L = { cle: new T.DirectionalLight('#fff1e2', 2.9), contre: new T.DirectionalLight('#b9d0ff', 1.8) }; L.cle.position.copy(U.uCle.value).multiplyScalar(9); L.contre.position.set(6, 3.5, -5); L.cle.castShadow = true; L.cle.shadow.mapSize.set(1536, 1536); const sc = L.cle.shadow.camera; sc.left = -2.4; sc.right = 2.4; sc.top = 2.4; sc.bottom = -3.2; sc.near = 4; sc.far = 14; L.cle.shadow.bias = -.0006; L.cle.shadow.normalBias = .022; L.cle.shadow.radius = 14; L.cle.shadow.intensity = .5; boucles.receiveShadow = false; if (leger) L.cle.castShadow = false; g.add(L.cle, L.cle.target, L.contre, L.contre.target);
  return { g, tete, dans, U, maj, yeux, colle, stickers: liste, lumieres: L, man, boucles };
}
