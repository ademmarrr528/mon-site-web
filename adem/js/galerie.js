/* La galerie dans l'œil : tous les projets sur un mur sans fin, vu depuis l'intérieur de la pupille.
   Tant que la caméra n'est pas entrée, on ne voit le mur qu'à travers la pupille (uPC, uPR : son centre et son rayon à l'écran). */
import * as T from 'three';
import { U, vignette } from './decor.js';
const mod = (a, n) => ((a % n) + n) % n, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;

export function creerGalerie(P, chemin, D) {
  const sc = new T.Scene(), geo = new T.PlaneGeometry(1, 1, 12, 12), C = { uR: U.uR, uPC: { value: new T.Vector2() }, uPR: { value: 0 }, uPA: { value: 0 }, uE: { value: 1 }, uCo: { value: .034 } };
  const TROU = 'uniform vec2 uR,uPC;uniform float uPR,uPA;float trou(){float d=distance(gl_FragCoord.xy,uPC);return smoothstep(uPR,uPR*.93-1.5,d)*uPA;}';
  const nuit = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: C, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${TROU}void main(){gl_FragColor=vec4(.012,.012,.014,trou());}` })); nuit.frustumCulled = false; nuit.renderOrder = -1; sc.add(nuit);
  /* chaque projet a sa couverture et deux autres visuels ; tous ouvrent le même projet */
  const vues = P.flatMap((p, i) => [{ p, i, src: p.image, f: p.haut ? 1.5 : 2 / 3 }, ...(p.mur ?? [0, 1]).map((m) => [].concat(m)).filter(([n]) => p.galerie?.[n]).map(([n, f = 2 / 3]) => ({ p, i, src: p.galerie[n].image, f }))]);
  const M = vues.map(({ p, i, src, f }, k) => { const u = { ...C, tI: { value: null }, uC: { value: new T.Color(p.couleur) }, uO: { value: 1 }, uS: { value: 0 }, uV: { value: 0 }, uF: { value: f } };
    const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 v;uniform float uE,uCo;void main(){v=uv;vec4 p=modelMatrix*vec4(position,1.);p.xy*=uE;p.z+=uCo*dot(p.xy,p.xy);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `${TROU}varying vec2 v;uniform sampler2D tI;uniform vec3 uC;uniform float uO,uS,uV,uF;
void main(){vec2 q=abs(v-.5)*vec2(2.,2.*uF)-vec2(1.,uF)+.05;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.05,a=smoothstep(.006,-.006,d)*trou();if(a<.01)discard;
 vec3 c=mix(uC*.35,texture2D(tI,(v-.5)*(1.-uS*.05)+.5).rgb,uV);vec2 e=(gl_FragCoord.xy/uR-.5)*2.;c*=uO*mix(1.,.38,smoothstep(.7,1.9,dot(e,e)));gl_FragColor=vec4(c,a);
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.position.z = 0; sc.add(m); return { m, u, p, i, k, src, x: 0, y: 0, w: 1, h: 1, col: 0, o: 1 }; });
  let W = 1, Wt = 1, H0 = [], NC = 0, file = 0;
  /* colonnes équilibrées : les affiches en hauteur d'abord, puis chaque colonne est mélangée. Chaque colonne boucle sur elle-même.
     Les visuels d'un même projet restent loin les uns des autres. */
  function ranger(AS) {
    const n = AS < .85 ? 5 : 7, J = .075; if (n !== NC) { NC = n; const col = Array.from({ length: n }, () => ({ h: 0, l: [] })); for (const o of [...M].sort((a, b) => b.u.uF.value - a.u.uF.value)) { const cout = (c, k) => c.h + Math.max(0, ...col.flatMap((d, q) => (d.l.some((v) => v.i === o.i) ? [[99, .7][Math.min(mod(k - q, n), mod(q - k, n))] ?? 0] : []))), c = col.reduce((a, b, k) => (cout(b, k) < cout(a, col.indexOf(a)) - .001 ? b : a)); c.h += o.u.uF.value + J; c.l.push(o); }
      col.forEach((c, k) => { c.l.sort((a, b) => mod(a.k * 7 + k * 3, 11) - mod(b.k * 7 + k * 3, 11)); let y = 0; for (const o of c.l) { o.col = k; o.y0 = y + o.u.uF.value / 2; y += o.u.uF.value + J; } }); H0 = col.map((c) => c.h); }
    W = Math.max(AS < .85 ? 4.6 * AS : 3.0, 10.5 * AS / (n * (1 + J) - 1.15), 11.5 / (Math.min(...H0) - 1.55)); Wt = n * W * (1 + J); for (const o of M) { o.w = W; o.h = W * o.u.uF.value; }
  }
  const api = { sc, C, x: 0, y: 0, survol: -1, ranger,
    charger() { if (file) return; file = 1; const l = [...M].sort((a, b) => (b.src === b.p.image) - (a.src === a.p.image)); /* les couvertures d'abord */ const suite = async () => { for (let o; (o = l.shift());) { const v = vignette(chemin(o.src), 600, Math.round(600 * o.u.uF.value)); await v.fini; if (v.t) { o.u.tI.value = v.t; o.pret = true; } } }; suite(); suite(); suite(); },
    maj(t, dt, defile) { const a = 1 - Math.exp(-dt * 8); for (const o of M) { const s = o.col % 2 ? 1 : -1, hc = H0[o.col] * W; o.x = mod(o.col * W * 1.075 + api.x, Wt) - Wt / 2; o.y = mod(-o.y0 * W + api.y + defile * (1 + s * .16) + t * .16 * s, hc) - hc / 2;
      const sur = api.survol === o.i; o.o = mix(o.o, api.survol >= 0 && !sur ? .5 : 1, a); o.u.uO.value = o.o; o.u.uS.value = mix(o.u.uS.value, sur ? 1 : 0, a); if (o.pret) o.u.uV.value = mix(o.u.uV.value, 1, a * .6); const k = 1 + o.u.uS.value * .05; o.m.position.set(o.x, o.y, 0); o.m.scale.set(o.w * k, o.h * k, 1); o.m.renderOrder = sur ? 1 : 0; } },
    /* quel projet est sous ce point de l'écran (en unités du plan, centre = 0) */
    viser(X, Y) { const R = X * X + Y * Y; let z = 0; for (let i = 0; i < 8; i++) z = C.uCo.value * R * (1 - z / D) ** 2; const k = (1 - z / D) / C.uE.value, x = X * k, y = Y * k; const o = M.find((o) => Math.abs(x - o.x) < o.w / 2 && Math.abs(y - o.y) < o.h / 2); return o ? o.i : -1; } };
  return api;
}
