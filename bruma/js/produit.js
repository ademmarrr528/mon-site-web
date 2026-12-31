/* Le produit : neuf pièces modélisées en code, aucune image 3D importée. */
import * as T from 'three';
import { LETTRES } from './logo.js';

/* Uniformes partagés par tous les shaders (décors + produit) */
export const U = {
  uR: { value: new T.Vector2(1, 1) }, uTemps: { value: 0 }, uBruit: { value: null },
  uDe: { value: 0 }, uVers: { value: 1 }, uM: { value: 0 }, uFoyer: { value: new T.Vector2(.5, .5) },
  uB1: { value: 9 }, uB2: { value: 9 }, uClair: { value: 0 }, uSombre: { value: 0 },
  uLoupe: { value: new T.Vector3(0, 0, 0) },
};
/* Quelle finition règne à cet endroit de l'écran ? (brûlure entre deux décors, ou trois colonnes) */
export const GLSL = /* glsl */`
uniform vec2 uR,uFoyer; uniform float uTemps,uDe,uVers,uM,uB1,uB2,uClair,uSombre; uniform sampler2D uBruit; uniform vec3 uLoupe;
vec3 un3(float i){return vec3(i<.5,i>.5&&i<1.5,i>1.5);}
float bruit(vec2 p){return texture2D(uBruit,p).r;}
vec4 regne(vec2 uv){
  float as=uR.x/uR.y;
  if(uB1<5.){
    float o=sin(uv.y*5.2+.6)*.045+sin(uv.y*2.3-.4)*.03, x=uv.x, s=1.4/uR.x;
    float a=smoothstep(uB1+o-s,uB1+o+s,x), b=smoothstep(uB2+o*1.1-s,uB2+o*1.1+s,x);
    float e=exp(-abs(x-uB1-o)*uR.x*.35)+exp(-abs(x-uB2-o*1.1)*uR.x*.35);
    return vec4(1.-a,a*(1.-b),b,e*.6);
  }
  if(uM<=.001) return vec4(un3(uDe),0.);
  if(uM>=.999) return vec4(un3(uVers),0.);
  vec2 p=(uv-uFoyer)*vec2(as,1.);
  float n=bruit(p*.42+uTemps*.006)*.62+bruit(p*1.3-uTemps*.01)*.28+bruit(p*4.1)*.10;
  float d=length(p*vec2(1.,.8))+(n-.5)*1.15, f=uM*(as+.95)-.42;
  float m=smoothstep(f+.045,f-.045,d);
  float e=exp(-abs(d-f)*26.)*smoothstep(0.,.08,uM)*smoothstep(1.,.9,uM);
  return vec4(mix(un3(uDe),un3(uVers),m),e);
}`;
export const lin = (h) => new T.Color(h);

/* Forme générale : anneaux empilés sur une section en rectangle arrondi.
   Chaque anneau : [y, largeur, profondeur, pente] ; la pente donne la coupe en biais. */
function loft(rings, { rayon = 1, seg = 14, haut = true, bas = true, bombe = 0 } = {}) {
  const PL = 14, pos = [], idx = [], N = 4 * (seg + 1) + 2 * PL;
  const contour = (w, d) => {
    const r = Math.min(w, d) / 2 * rayon, o = [];
    for (let q = 0; q < 4; q++) {
      const sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1;
      for (let i = 0; i <= seg; i++) { const a = (q + i / seg) * Math.PI / 2; o.push([sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r]); }
      if (q === 0 || q === 2) for (let i = 1; i <= PL; i++) o.push([sx * (w / 2 - r) * (1 - 2 * i / (PL + 1)), sz * d / 2]); // grandes faces
    }
    return bombe ? o.map(([x, z]) => [x, z * (1 + bombe * (1 - (2 * x / w) ** 2))]) : o;
  };
  const ring = ([y, w, d, k = 0]) => { for (const [x, z] of contour(w, d)) pos.push(x, y + k * x, z); };
  const bande = (a, b) => { const o = pos.length / 3; ring(a); ring(b); for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(o + i, o + N + i, o + j, o + j, o + N + i, o + N + j); } };
  rings.lisse ? (() => { const o = pos.length / 3; rings.forEach(ring); for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = o + r * N, b = a + N; idx.push(a + i, b + i, a + j, a + j, b + i, b + j); } })() : rings.slice(1).forEach((r, i) => bande(rings[i], r));
  const bouchon = (r, h) => { const o = pos.length / 3; ring(r); pos.push(0, r[0], 0); for (let i = 0; i < N; i++) { const j = (i + 1) % N; h ? idx.push(o + i, o + N, o + j) : idx.push(o + j, o + N, o + i); } };
  if (haut) bouchon(rings[rings.length - 1], true); if (bas) bouchon(rings[0], false);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const lisse = (a) => { a.lisse = true; return a; };
/* bord arrondi : quelques anneaux qui rentrent */
const bord = (y, w, d, k, r, sens) => [0, .25, .5, .75, 1].map((t) => { const a = (sens > 0 ? t : 1 - t) * Math.PI / 2; return [y + sens * r * (Math.sin(a) - 1), w - 2 * r * (1 - Math.cos(a)), d - 2 * r * (1 - Math.cos(a)), k]; });

/* Matière dont la couleur suit la finition, et qui s'efface sous la loupe */
function matiere(mat, coul, { loupe = false, verre = false, extra } = {}) {
  const c = { uC: { value: coul.map(lin) }, ...extra };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, c);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}\nuniform vec3 uC[3];vec4 gR;${extra ? 'uniform vec4 uLiq;uniform float uSouffle;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${loupe ? 'if(uLoupe.z>1.&&distance(gl_FragCoord.xy,uLoupe.xy)<uLoupe.z)discard;' : ''}
      gR=regne(gl_FragCoord.xy/uR); vec3 cT=uC[0]*gR.x+uC[1]*gR.y+uC[2]*gR.z; ${extra ? 'cT=mix(cT,uLiq.rgb,uLiq.a);' : ''} diffuseColor.rgb*=cT;`)
      .replace('#include <opaque_fragment>', `${verre ? `
        float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2); float lu=dot(outgoingLight,vec3(.33));
        diffuseColor.a=clamp((diffuseColor.a+fr*.5+lu*.38)*(1.-uClair*.35),0.,1.);` : ''}
        outgoingLight+=vec3(1.,.72,.5)*gR.w*1.6;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => [loupe, verre, !!extra].join();
  return mat;
}

function toile(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const tracerB = (x, cx, cy, h, col) => { const s = h / 100; x.save(); x.translate(cx - 47.5 * s, cy - 50 * s); x.scale(s, s); x.fillStyle = col; x.fill(new Path2D(LETTRES[0].d)); x.restore(); };

/* Le circuit : pistes dorées + une carte de phases pour faire courir les étincelles */
function circuit() {
  const S = 1024, pistes = []; let g = 11; const R = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  for (let c = 0; c < 4; c++) for (let i = 0; i < 17; i++) {
    const u = (i - 8) * 22, e = Math.abs(i - 8), l1 = 28 + (8 - e) * 11, k = (R() < .5 ? 26 : 52) + e * 6, d = Math.sign(i - 8 || 1), fin = 300 + R() * 165;
    pistes.push([c, [[u, 214], [u, 214 + l1], [u + d * k, 214 + l1 + k], [u + d * k, Math.max(fin, 214 + l1 + k + 8)]]]);
  }
  const tour = (x, c) => { x.translate(S / 2, S / 2); x.rotate(c * Math.PI / 2); };
  const map = toile(S, S, (x) => {
    x.fillStyle = '#0b0c0d'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 240; i++) { x.fillStyle = `rgba(255,255,255,${R() * .035})`; x.fillRect(R() * S, R() * S, R() * 90, 2); }
    x.strokeStyle = '#7a5a22'; x.lineWidth = 3; x.strokeRect(10, 10, S - 20, S - 20);
    for (const [c, p] of pistes) { x.save(); tour(x, c); x.strokeStyle = '#b8742c'; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); const [a, b] = p[3]; x.fillStyle = '#e5b45a'; x.beginPath(); x.arc(a, b, 8, 0, 7); x.fill(); x.fillStyle = '#0b0c0d'; x.beginPath(); x.arc(a, b, 3.2, 0, 7); x.fill(); x.restore(); }
    x.fillStyle = '#e9ecee'; x.font = '600 17px monospace'; [['BR-01', 70, 120], ['C14', 850, 330], ['R7', 120, 700], ['U2', 860, 720], ['+ BAT −', 300, 990]].forEach((t) => x.fillText(...t));
    for (const [a, b] of [[62, 62], [S - 62, 62], [62, S - 62], [S - 62, S - 62]]) { x.fillStyle = '#d9a94f'; x.beginPath(); x.arc(a, b, 38, 0, 7); x.fill(); }
  });
  const phase = toile(S, S, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
    pistes.forEach(([c, p], n) => { x.save(); tour(x, c); x.lineWidth = 9; x.lineCap = 'butt'; let L = 0; const tot = p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0); for (let i = 1; i < 4; i++) { const [a, b] = p[i - 1], [q, r] = p[i], l = Math.hypot(q - a, r - b), pas = Math.ceil(l / 5); for (let k = 0; k < pas; k++) { const t0 = k / pas, t1 = Math.min(1, (k + 3) / pas); x.strokeStyle = `rgb(${Math.round(20 + 235 * (L + l * t0) / tot)},${(n * 67) % 256},255)`; x.beginPath(); x.moveTo(a + (q - a) * t0, b + (r - b) * t0); x.lineTo(a + (q - a) * t1, b + (r - b) * t1); x.stroke(); } L += l; } x.restore(); }); });
  phase.colorSpace = T.NoColorSpace; return { map, phase };
}
let CIRC, GRAV, HALO;

export const DECAL = { base: -1.15, coque: -.35, chassis: 3.75, batterie: 3.75, carte: 3.75, joint: 4.75, anneau: 5.45, resist: 5.95, pod: 6.6 };
const RETARD = { pod: 0, resist: .1, anneau: .2, joint: .3, carte: .4, chassis: .4, batterie: .4, base: .15, coque: .05 };
export const CENTRE = { base: .1, coque: 2, chassis: 2.3, batterie: 1.35, carte: 2.85, joint: 3.72, anneau: 3.8, resist: 4.05, pod: 4.55 };
const K = .2; // pente de la coupe

export function creerProduit({ studio = false } = {}) {
  CIRC ||= circuit();
  GRAV ||= toile(1024, 256, (x) => { x.scale(1024 / 572, 1024 / 572); x.translate(20, 20); x.fillStyle = '#fff'; for (const L of LETTRES) { x.save(); x.translate(L.x, 0); x.fill(new Path2D(L.d)); x.restore(); } });
  const g = new T.Group(), P = {}, uLiq = { value: new T.Vector4(0, 0, 0, 0) }, uSouffle = { value: 0 };
  const piece = (n) => { const o = new T.Group(); g.add(o); P[n] = o; return o; };
  const add = (n, geo, mat, ordre = 0) => { const m = new T.Mesh(geo, mat); m.renderOrder = ordre; (P[n] || piece(n)).add(m); return m; };
  const std = (o) => new T.MeshStandardMaterial(o);

  /* 1. socle */
  const acier = matiere(std({ metalness: 1, roughness: .16 }), ['#9aa0a8', '#e39a7c', '#c9ced0'], { loupe: true });
  add('base', loft(lisse([...bord(.0, 1.2, .5, 0, .07, -1), [.2, 1.24, .54, 0]]), { bombe: .16 }), acier);
  const port = add('base', loft([[-.012, .36, .13, 0], [.03, .36, .13, 0]]), std({ color: '#030303', roughness: .6 }));
  port.position.y = 0;

  /* 2. coque */
  const cq = matiere(new T.MeshPhysicalMaterial({ metalness: .9, roughness: .4, clearcoat: .35, clearcoatRoughness: .3, side: T.DoubleSide }), ['#878d97', '#ee6f70', '#4f720a'], { loupe: true });
  add('coque', loft(lisse([...bord(.215, 1.27, .57, 0, .025, -1), [1.4, 1.27, .57, 0], [2.6, 1.27, .57, 0], ...bord(3.74, 1.27, .57, K, .025, 1)]), { haut: false, bas: false, bombe: .16 }), cq);
  add('coque', loft([[.25, 1.17, .47, 0], [3.735, 1.17, .47, K]], { haut: false, bas: false, bombe: .16 }), cq);
  const gr = matiere(std({ map: GRAV, transparent: true, metalness: .3, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }), ['#050506', '#2a090d', '#0a1002'], { loupe: true });
  const dg = new T.PlaneGeometry(1.5, .375, 1, 12); for (let i = 0, q = dg.attributes.position; i < q.count; i++) q.setZ(i, -.285 * .16 * (2 * q.getY(i) / 1.27) ** 2); const dec = add('coque', dg, gr, 1); dec.rotation.z = Math.PI / 2; dec.position.set(0, 1.12, .285 * 1.16 + .003);

  /* 3. châssis */
  const nylon = std({ color: '#25282c', roughness: .55, metalness: .35 });
  const ch = add('chassis', loft([[.36, 1.08, .1, 0], [3.42, 1.08, .1, 0]], { rayon: .6 }), nylon); ch.position.z = -.14;
  for (const s of [-1, 1]) { const r = add('chassis', new T.BoxGeometry(.055, 3.06, .34), nylon); r.position.set(s * .53, 1.89, 0); for (let i = 0; i < 4; i++) { const c = add('chassis', new T.BoxGeometry(.03, .16, .12), nylon); c.position.set(s * .565, .75 + i * .78, 0); } }

  /* 4. batterie */
  const bt = add('batterie', loft(lisse([...bord(.45, .96, .3, 0, .05, -1), [1.4, .96, .3, 0], ...bord(2.24, .96, .3, 0, .05, 1)]), { rayon: .75 }), std({ color: '#6d737b', metalness: .85, roughness: .36 })); bt.position.z = .05;
  const lm = add('batterie', loft([[.47, .975, .315, 0], [.6, .975, .315, 0]], { rayon: .75 }), std({ color: '#c9f40a', roughness: .5 })); lm.position.z = .05;

  /* 5. carte et composants */
  const pcb = std({ map: CIRC.map, roughness: .42, metalness: .45, emissiveMap: CIRC.phase, emissive: '#ffffff' });
  pcb.onBeforeCompile = (s) => { s.uniforms.uTemps = U.uTemps; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTemps;').replace('#include <emissivemap_fragment>', `vec3 ph=texture2D(emissiveMap,vEmissiveMapUv).rgb; float q=fract(ph.r-uTemps*.42-ph.g*3.1+10.); totalEmissiveRadiance=vec3(1.,.36,.06)*3.2*smoothstep(.93,1.,ph.b)*smoothstep(.10,.0,abs(q-.5));`); };
  const plaque = add('carte', new T.BoxGeometry(.98, .98, .045), [nylon, nylon, nylon, nylon, pcb, nylon]); plaque.position.set(0, 2.85, .12);
  const comps = []; const comp = (geo, mat, x, y, z, d) => { const m = add('carte', geo, mat); m.position.set(x, 2.85 + y, .143 + z); comps.push({ m, p: m.position.clone(), d }); return m; };
  const noir = std({ color: '#101113', roughness: .5, metalness: .25 }), argent = std({ color: '#d9dde0', metalness: 1, roughness: .25 }), or = std({ color: '#e0b050', metalness: 1, roughness: .25 }), creme = std({ color: '#c2a276', roughness: .6 }), blanc = std({ color: '#ebe7d9', roughness: .5 });
  const puceT = toile(512, 512, (x) => { x.fillStyle = '#17181a'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#2b2d30'; x.lineWidth = 6; x.strokeRect(22, 22, 468, 468); tracerB(x, 256, 256, 250, '#f4f5f6'); x.fillStyle = '#777'; x.beginPath(); x.arc(56, 456, 10, 0, 7); x.fill(); });
  comp(new T.BoxGeometry(.36, .36, .05), [noir, noir, noir, noir, std({ map: puceT, roughness: .5 }), noir], 0, 0, .025, 0);
  const pat = new T.InstancedMesh(new T.BoxGeometry(.009, .032, .014), argent, 68), M = new T.Matrix4();
  for (let c = 0, n = 0; c < 4; c++) for (let i = 0; i < 17; i++) { M.makeRotationZ(c * Math.PI / 2); const v = new T.Vector3((i - 8) * .0205, .192, .01).applyMatrix4(M); M.setPosition(v); pat.setMatrixAt(n++, M); }
  pat.position.set(0, 2.85, .143); P.carte.add(pat);
  let gn = 5; const R = () => { gn = (gn * 16807) % 2147483647; return gn / 2147483647; };
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + R() * .1, r = .31 + R() * .11, x = Math.max(-.43, Math.min(.43, Math.cos(a) * r * 1.15)), y = Math.max(-.4, Math.min(.43, Math.sin(a) * r * 1.15)), h = R() < .5; const c = comp(new T.BoxGeometry(h ? .05 : .028, h ? .028 : .05, .024), i % 3 ? creme : noir, x, y, .012, .2 + R() * .5); for (const s of [-1, 1]) { const e = new T.Mesh(new T.BoxGeometry(h ? .011 : .03, h ? .03 : .011, .026), argent); e.position[h ? 'x' : 'y'] = s * .024; c.add(e); } }
  for (const [x, y] of [[-.43, .43], [.43, .43], [-.43, -.43], [.43, -.43]]) { const v = comp(new T.CylinderGeometry(.034, .034, .02, 24), or, x, y, .012, .75); v.rotation.x = Math.PI / 2; const f = new T.Mesh(new T.CylinderGeometry(.017, .017, .022, 6), noir); v.add(f); }
  const cap = comp(new T.CylinderGeometry(.052, .052, .035, 32), argent, -.3, .27, .018, .6); cap.rotation.x = Math.PI / 2; cap.add(new T.Mesh(new T.CylinderGeometry(.018, .018, .037, 20), noir));
  comp(new T.BoxGeometry(.21, .085, .06), blanc, -.05, -.4, .03, .65); for (let i = 0; i < 5; i++) comp(new T.BoxGeometry(.016, .04, .065), noir, -.13 + i * .04, -.41, .031, .65);
  comp(new T.BoxGeometry(.11, .11, .05), noir, .29, -.29, .025, .55);

  /* 6. joint */
  add('joint', loft([[3.68, 1.12, .43, K], [3.75, 1.12, .43, K]]), std({ color: '#c9f40a', roughness: .45, emissive: '#7a9400', emissiveIntensity: .5 }));

  /* 7. anneau lumineux et son halo */
  const lum = matiere(new T.MeshBasicMaterial({ toneMapped: false }), ['#ffe9d2', '#fff0ee', '#f6ffd2'], { loupe: true });
  add('anneau', loft([[3.755, 1.25, .55, K], [3.8, 1.25, .55, K]], { bombe: .16 }), lum);
  const uH = { value: 1 };
  const halo = new T.Mesh(new T.PlaneGeometry(3.1, 1.7), new T.ShaderMaterial({ uniforms: { ...U, uH, uS: uSouffle }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec3 p=position;p.y+=p.x*.2;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `${GLSL}uniform float uH,uS;varying vec2 v;void main(){vec4 r=regne(gl_FragCoord.xy/uR);vec3 c=vec3(1.,.55,.22)*r.x+vec3(1.,.50,.50)*r.y+vec3(.72,.95,.12)*r.z;
      float x=abs(v.x)*1.55,y=abs(v.y)*.85;float w=smoothstep(.95,.35,x);float co=exp(-y*y*900.)*w*.75,ha=exp(-y*11.)*w*.42+exp(-length(vec2(x*.9,y*1.5))*4.6)*.38;
      float pt=0.;for(int s=-1;s<=1;s+=2){vec2 q=vec2(v.x*1.55-float(s)*.66,v.y*.85);pt+=.010/(dot(q,q)*22.+.012)*exp(-length(q)*5.);}
      float k=uH*(1.+uS*1.4)*(1.-uClair*.8);gl_FragColor=vec4((c*(ha+pt*.55)+vec3(1.,.93,.85)*(co+pt*.4))*k*smoothstep(1.,.7,abs(v.x))*smoothstep(1.,.6,abs(v.y)),1.);}` }));
  halo.renderOrder = 6; halo.position.set(0, 3.78, .34); P.anneau.add(halo);

  /* 8. résistance */
  const cy = (r1, r2, h, y, m) => { const o = add('resist', new T.CylinderGeometry(r1, r2, h, 32), m); o.position.y = y; return o; };
  cy(.075, .075, .75, 4.2, argent); cy(.13, .13, .12, 3.86, argent); cy(.1, .1, .16, 4.62, blanc); cy(.17, .19, .05, 3.79, or);
  for (let i = 0; i < 4; i++) { const t = add('resist', new T.TorusGeometry(.079, .006, 8, 28), or); t.rotation.x = Math.PI / 2; t.position.y = 4 + i * .07; }

  /* 9. réservoir */
  const verre = matiere(new T.MeshPhysicalMaterial({ color: '#1c1c1c', metalness: 0, roughness: .06, transparent: true, opacity: .05, side: T.DoubleSide, depthWrite: false }), ['#aab4c0', '#ffd0d0', '#dfeeb8'], { loupe: false, verre: true });
  const corps = lisse([[3.815, 1.25, .55, K], [3.86, 1.27, .57, K], [4.2, 1.25, .56, K * .5], [4.7, 1.18, .52, 0], [5.05, 1.1, .46, 0], ...bord(5.2, 1.07, .44, 0, .06, 1)]);
  add('pod', loft(corps, { bombe: .16 }), verre, 4);
  add('pod', loft(lisse([[3.87, 1.13, .43, K], [4.7, 1.06, .4, 0], [5.0, .98, .35, 0]]), { haut: true, bas: true }), verre, 3);
  const liq = matiere(new T.MeshPhysicalMaterial({ roughness: .25, metalness: 0, specularIntensity: .35, transparent: !studio, opacity: studio ? 1 : .82, emissive: '#fff', emissiveIntensity: 1 }), ['#ff7600', '#ff5868', '#9fd800'], { extra: { uLiq, uSouffle } });
  if (studio) { P.pod.add(Object.assign(new T.Mesh(new T.PlaneGeometry(1.7, 1.3), new T.MeshBasicMaterial({ map: toile(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 6, 128, 128, 126); g.addColorStop(0, '#ffe6c8'); g.addColorStop(.45, '#8a7360'); g.addColorStop(1, '#050506'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }) })), { name: 'fond' })); const f = P.pod.getObjectByName('fond'); f.position.set(.14, 4.25, -.42); }
  const obc = liq.onBeforeCompile; liq.onBeforeCompile = (s) => { obc(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY=position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <emissivemap_fragment>', 'float bas=smoothstep(4.75,3.75,vY);totalEmissiveRadiance=cT*(mix(.30,.72,bas)+uSouffle*.4)*(1.-uClair*.72);diffuseColor.rgb*=mix(.45,.8,uClair);'); };
  add('pod', loft(lisse([[3.89, 1.11, .41, K], [4.2, 1.1, .405, K * .5], [4.66, 1.05, .385, 0]]), { bombe: .16 }), studio ? new T.MeshPhysicalMaterial({ transmission: 1, thickness: .55, ior: 1.38, roughness: .03, attenuationColor: new T.Color('#ffbe6a'), attenuationDistance: .46, emissive: '#ff7a00', emissiveIntensity: .12 }) : liq, 2);
  const bec = verre;
  add('pod', loft(lisse([[4.72, .16, .14, 0], [4.9, .26, .18, 0], [5.17, .46, .24, 0]]), { haut: false }), bec, 5);

  const etat = { ex: 0, comp: 1 };
  return { g, P, uLiq, uSouffle, uH, halo, etat,
    poser(ex, cp) { for (const n in P) { const r = RETARD[n]; const t = Math.min(1, Math.max(0, (ex * 1.4 - r))); P[n].position.y = DECAL[n] * (t * t * (3 - 2 * t)); }
      for (const c of comps) { const t = 1 - Math.min(1, Math.max(0, (cp * 1.75 - c.d) / .75)), e = t * t * t; c.m.position.copy(c.p); if (e) { c.m.position.x += c.p.x * e * 2.6; c.m.position.y += (c.p.y - 2.85) * e * 2.6; c.m.position.z += e * (1 + c.d); } c.m.visible = t < .995; } } };
}

/* Studio photo : panneaux lumineux reflétés par le métal et le verre */
export function studioEnv(renderer) {
  const s = new T.Scene(); s.background = new T.Color('#050607');
  const pan = (w, h, x, y, z, i, c = '#fff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  pan(2.2, 9, -6, 1, 3.2, 9, '#eef3ff'); pan(.7, 9, 5.5, 0, 3.6, 13); pan(1.4, 8, 6, 1, -3, 7, '#dfe8ff'); pan(7, 2.4, 0, 7, 1, 4); pan(2.6, 8, -3.6, .5, 6.6, 3.2); pan(1.6, 7, -1.2, .8, 8, 1.3); pan(1.1, 7, 4.2, .5, 7, 1.6); pan(5, 1.6, 1, -6, 3, 2.4); pan(1.2, 8, -6, 0, -4, 5);
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, .025).texture; p.dispose(); return t;
}
