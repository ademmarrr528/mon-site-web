/* La carte des projets : un rectangle aux coins ronds qui flotte.
   Dans un projet, l'image suivante monte et recouvre la précédente. D'un projet à l'autre, la carte entière s'en va et la suivante arrive.
   Les images gardent leur format : la carte les recadre toute seule, quelle que soit sa taille. */
import * as T from 'three';
import { photo } from './decor.js';

const COINS = /* glsl */`float coins(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`;
const DIST = 11.6; /* trajet d'une carte qui sort de l'écran */

export function creerCarte(leger) {
  const g = new T.Group(), geo = new T.PlaneGeometry(2, 2, 24, 24), C = { uB: { value: new T.Vector2(4, 3) }, uRa: { value: .3 }, uV: { value: 0 }, uS: { value: 0 } }, vide = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); vide.needsUpdate = true;
  const COURBE = 'uniform vec2 uB;uniform float uV,uD;varying vec2 v;vec4 place(vec2 q,vec2 b){vec3 p=vec3(q*b,0.);p.y+=uV*(1.-q.x*q.x)*.5;float a=uD*.085,c=cos(a),s=sin(a);p=vec3(p.x,c*p.y,-s*p.y);p.y+=uD;p.z-=abs(uD)*.32;return projectionMatrix*modelViewMatrix*vec4(p,1.);}';
  const faire = () => {
    const u = { ...C, uD: { value: 0 }, uF: { value: 0 }, tA: { value: vide }, tB: { value: vide }, iA: { value: new T.Vector4(1.5, .5, 1, 0) }, iB: { value: new T.Vector4(1.5, .5, 1, 0) }, yA: { value: .5 }, yB: { value: .5 }, cA: { value: new T.Color() }, cB: { value: new T.Color() } };
    const ombre = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `${COURBE}void main(){v=position.xy*(uB+2.);gl_Position=place(position.xy,uB+2.);}`, fragmentShader: `${COINS}varying vec2 v;uniform vec2 uB;uniform float uRa;void main(){float d=coins(v+vec2(0.,.42),uB-.25,uRa+.2);gl_FragColor=vec4(0.,0.,.01,.46*pow(smoothstep(1.55,-.5,d),2.));}` }));
    const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, toneMapped: false, vertexShader: `${COURBE}void main(){v=position.xy;gl_Position=place(v,uB);}`,
      fragmentShader: `${COINS}varying vec2 v;uniform vec2 uB;uniform float uRa,uF,uS;uniform sampler2D tA,tB;uniform vec4 iA,iB;uniform vec3 cA,cB;uniform float yA,yB; /* i : format, centrage, agrandissement, présence */
vec2 cadre(vec2 p,vec4 i,float uCy){float R=uB.x/uB.y;vec2 s=R>i.x?vec2(1.,i.x/R):vec2(R/i.x,1.);return (p-.5)*s/i.z+.5+(vec2(i.y,uCy)-.5)*(1.-s);}
void main(){vec2 p=v*.5+.5;float d=coins(v*uB,uB,uRa),e=max(fwidth(d),1e-4),al=smoothstep(e*.5,-e*.5,d);if(al<.004)discard;
 float f=uF,bord=f*1.14-.14*v.x*v.x,z=1.+uS*.025;vec2 q=(p-.5)/z+.5;
 vec2 a=vec2(q.x,q.y-f*.34),b=(vec2(q.x,q.y+(1.-f)*.34)-.5)/(1.+.14*(1.-f))+.5;
 vec3 A=mix(cA*.45,texture2D(tA,cadre(a,iA,yA)).rgb,iA.w),B=mix(cB*.45,texture2D(tB,cadre(b,iB,yB)).rgb,iB.w);
 float m=sin(3.14159*f);A*=1.-.5*f-.45*m*exp(-max(0.,p.y-bord)*7.);
 float w=f<.0005?0.:smoothstep(.0015,-.0015,p.y-bord);vec3 c=mix(A,B,w);
 c+=.09*smoothstep(.030,.0,abs(d+.018))*smoothstep(-1.,1.,v.y);gl_FragColor=vec4(c,al);
#include <colorspace_fragment>
}` })); ombre.renderOrder = 1; m.renderOrder = 2; for (const o of [ombre, m]) { o.frustumCulled = false; g.add(o); } return { u, m, ombre };
  };
  const X = [faire(), faire()], cible = new T.Mesh(new T.PlaneGeometry(2, 2)); cible.visible = false; g.add(cible);
  const TX = new Map(), prendre = (vue) => { if (!vue) return null; if (!TX.has(vue.url)) TX.set(vue.url, photo(vue.url, leger ? 1000 : 1700)); return TX.get(vue.url); };
  const poser = (u, l, vue) => { const p = prendre(vue); u['t' + l].value = p?.t || vide; if (vue) { if (p.t && !p.v0) p.v0 = performance.now(); u['i' + l].value.set(p.r || 1.5, vue.x ?? .5, vue.zoom || 1, p.v0 ? Math.min(1, (performance.now() - p.v0) / 450) : 0); u['y' + l].value = vue.y ?? .5; u['c' + l].value.set(vue.c); } };
  return { g, cible, C, prendre,
    taille(l, h) { C.uB.value.set(l / 2, h / 2); C.uRa.value = Math.min(l, h) * .075; cible.scale.set(l / 2, h / 2, 1); },
    /* q : position dans la suite de vues ; par : vues par projet ; entre : 0 en place, −1 sous l'écran, 1 au-dessus */
    maj(vues, q, par, entre) {
      const n = Math.floor(q), f = q - n, change = f > .0005 && Math.floor(n / par) !== Math.floor((n + 1) / par), [a, b] = X; for (let i = n - 1; i < n + 4; i++) prendre(vues[i]);
      poser(a.u, 'A', vues[n]); if (!change) poser(a.u, 'B', vues[n + 1]); a.u.uF.value = change ? 0 : f; a.u.uD.value = (change ? f : 0) * DIST + entre * DIST;
      b.m.visible = b.ombre.visible = change; if (change) { poser(b.u, 'A', vues[n + 1]); b.u.uF.value = 0; b.u.uD.value = (f - 1) * DIST; }
    } };
}
