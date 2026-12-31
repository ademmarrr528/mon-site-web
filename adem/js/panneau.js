/* Le panneau d'affichage : des lames à trois faces qui pivotent pour changer d'image, comme dans la rue.
   Une vue = une image. q : position dans la suite de vues (2.5 = à mi-chemin entre la 3e et la 4e). */
import * as T from 'three';
import { vignette } from './decor.js';
export const RATIO = 1.5;

export function creerPanneau(vues, leger) {
  const g = new T.Group(), N = leger ? 12 : 20, l = RATIO * 2 / N, A = l / (2 * Math.sqrt(3)), P = [], F = [], V = [], I = [];
  for (let s = 0; s < N; s++) for (let f = 0; f < 3; f++) { const o = P.length / 3, c = (s + .5) * l - RATIO; for (const [a, b] of [[-.5, -1], [.5, -1], [.5, 1], [-.5, 1]]) { P.push(c, a * l, b); F.push(f); V.push((s + .5 + a) / N, b * .5 + .5); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('aF', new T.Float32BufferAttribute(F, 1)); geo.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); geo.setIndex(I);
  const vide = new T.DataTexture(new Uint8Array([20, 20, 22, 255]), 1, 1); vide.colorSpace = T.SRGBColorSpace; vide.needsUpdate = true;
  const u = { uQ: { value: 0 }, uA: { value: A }, uN: { value: N }, t0: { value: vide }, t1: { value: vide }, t2: { value: vide }, uL: { value: 1 }, uS: { value: 0 } };
  const lames = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, side: 2, toneMapped: false,
    vertexShader: `attribute float aF;uniform float uQ,uA;varying vec2 v;varying float vF,vZ,vM;
void main(){v=uv;vF=aF;float q=floor(uQ),f=uQ-q,d=position.x/${(RATIO * 2).toFixed(1)}+.5,k=smoothstep(d*.5,d*.5+.5,f),a=(aF-q-k)*2.0943951;vM=1.-abs(k*2.-1.);
 vec3 n=vec3(sin(a),0.,cos(a)),t=vec3(cos(a),0.,-sin(a)),p=vec3(position.x,position.z,-uA)+n*uA+t*position.y*mix(.97,1.012,smoothstep(.9,1.,n.z));vZ=n.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D t0,t1,t2;uniform float uL,uN,uS;varying vec2 v;varying float vF,vZ,vM;
void main(){if(vM<.03&&vZ<.5)discard; /* lame au repos : ses faces cachées ne bavent pas aux jointures */
 vec3 c=vF<.5?texture2D(t0,v).rgb:vF<1.5?texture2D(t1,v).rgb:texture2D(t2,v).rgb;
 float j=smoothstep(.955,1.,abs(fract(v.x*uN)-.5)*2.);c*=1.-j*(.03+.5*vM);
 c*=mix(.12,1.,smoothstep(-.2,.96,vZ));float x=abs(fract(v.x*3.)-.5)*2.;c*=1.+.16*exp(-pow((1.-v.y)*3.4,2.))*(1.-x*x*.8)+uS*.06;
 gl_FragColor=vec4(c*uL,1.);
#include <colorspace_fragment>
}` })); g.add(lames);
  /* le cadre, le mât et les trois lampes */
  const fer = new T.MeshStandardMaterial({ color: '#1b1c21', roughness: .42, metalness: .7 }), boite = (w, h, p, x, y, z, m = fer) => { const b = new T.Mesh(new T.BoxGeometry(w, h, p), m); b.position.set(x, y, z); g.add(b); return b; }, e = .05, L = RATIO * 2 + e * 2;
  boite(L, e, .2, 0, 1 + e / 2, -.05); boite(L, e * 1.6, .2, 0, -1 - e * .8, -.05); boite(e, 2, .2, -RATIO - e / 2, 0, -.05); boite(e, 2, .2, RATIO + e / 2, 0, -.05); boite(L, 2.1, .02, 0, 0, -.17);
  { const p = new T.Mesh(new T.CylinderGeometry(.085, .085, 9, 28), fer); p.position.set(0, -5.5, -.16); g.add(p); }
  const chaud = new T.MeshBasicMaterial({ color: new T.Color('#fff0d6').multiplyScalar(1.6), toneMapped: false });
  for (const x of [-1, 0, 1]) { const b = new T.Mesh(new T.CylinderGeometry(.011, .011, .34, 8), fer); b.position.set(x * RATIO * .667, 1.14, .10); b.rotation.x = .95; g.add(b); const t = boite(.26, .035, .09, x * RATIO * .667, 1.245, .25); t.rotation.x = .5; const n = boite(.22, .008, .06, x * RATIO * .667, 1.226, .245, chaud); n.rotation.x = .5; }
  { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#1b1c21'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#e9eaec'; x.font = '600 34px "Inter Tight",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Adem Marine', 256, 34); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(.56, .07), new T.MeshBasicMaterial({ map: t })); m.position.set(0, -1 - e * .8, .053); g.add(m); }
  const cible = new T.Mesh(new T.PlaneGeometry(RATIO * 2, 2)); cible.visible = false; g.add(cible);

  const TX = [], larg = leger ? 1100 : 1620, prendre = (i) => (i < 0 || i >= vues.length ? null : TX[i] ||= vignette(vues[i].url, larg, Math.round(larg / RATIO), vues[i].zoom));
  return { g, cible, u, prendre, maj(q) { u.uQ.value = q; const n = Math.floor(q), f = q - n; for (let i = n - 1; i < n + 4; i++) prendre(i); for (const i of [n, n + 1, f > .5 ? n + 2 : n - 1]) { const v = prendre(i); u['t' + ((i % 3) + 3) % 3].value = v?.t || vide; } } };
}
