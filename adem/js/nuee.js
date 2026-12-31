/* La nuée : des projets qui sortent du hoodie et tournent autour du personnage, pendant la présentation. */
import * as T from 'three';
import { photo } from './decor.js';
const mix = (a, b, t) => a + (b - a) * t, borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), rebond = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

export function creerNuee(liste, chemin) {
  const g = new T.Group(), geo = new T.PlaneGeometry(2 / 3, 1), M = liste.map((o) => {
    const u = { tI: { value: null }, uC: { value: new T.Color(o.p.couleur) }, uV: { value: 0 } };
    const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform sampler2D tI;uniform vec3 uC;uniform float uV;void main(){vec2 b=vec2(.3333,.5),q=abs((v-.5)*vec2(.6667,1.))-b+.05;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.05,e=max(fwidth(d),1e-4),a=smoothstep(e*.5,-e*.5,d);if(a<.004)discard;gl_FragColor=vec4(mix(uC*.6,texture2D(tI,v).rgb,uV),a);
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 1; g.add(m); return { m, u, i: o.i, p: o.p, s: 0 }; });
  let file = 0; g.visible = false;
  const api = { g, M, survol: -1,
    charger() { if (file) return; file = 1; (async () => { for (const o of M) { const v = photo(chemin(o.p.image), 460); await v.fini; if (v.t) { o.u.tI.value = v.t; o.pret = true; } } })(); },
    /* k : 0 rangées dans le hoodie, 1 en orbite   c : centre de l'orbite   Rx, Rz, Ry : ses rayons   h : hauteur d'une carte   tour : angle ajouté par le défilement */
    maj(t, dt, k, c, Rx, Rz, Ry, h, tour) {
      g.visible = k > .002; if (!g.visible) return; const n = M.length, a = 1 - Math.exp(-dt * 9);
      M.forEach((o, j) => { const e = borne(k * 1.7 - j / n * .7), r = rebond(e), th = j / n * 6.2832 + t * .13 + tour, x = Math.cos(th), z = Math.sin(th); o.s = mix(o.s, api.survol === o.i ? 1 : 0, a); if (o.pret) o.u.uV.value = mix(o.u.uV.value, 1, a * .6);
        o.m.position.set(c.x + x * Rx * r, c.y + mix(-1.6, -z * Ry - Math.max(0, z) ** 2 * 2.7 + Math.sin(t * .8 + j * 2.1) * .12, r), c.z + mix(.2, z * Rz + .4, r)); o.m.rotation.set(0, -x * .38, x * -.10 + Math.sin(t * .6 + j) * .03); o.m.scale.setScalar(h * Math.max(.001, e < 1 ? r : 1) * (1 + o.s * .14)); });
    } };
  return api;
}
