/* Uniformes partagés et GLSL des mondes : trois décors, une teinte par projet, et une brûlure qui passe de l'un à l'autre. */
import * as T from 'three';
export const U = {
  uR: { value: new T.Vector2(1, 1) }, uTemps: { value: 0 }, uBruit: { value: null }, uDe: { value: 0 }, uVers: { value: 1 }, uM: { value: 0 }, uFoyer: { value: new T.Vector2(.5, .5) }, uSombre: { value: 0 },
  uTA: { value: new T.Vector4(0, 0, 0, 0) }, uTB: { value: new T.Vector4(0, 0, 0, 0) },
};
export const GLSL = /* glsl */`
uniform vec2 uR,uFoyer; uniform float uTemps,uDe,uVers,uM,uSombre; uniform sampler2D uBruit; uniform vec4 uTA,uTB;
vec3 un3(float i){return vec3(i<.5,i>.5&&i<1.5,i>1.5);}
float bruit(vec2 p){return texture2D(uBruit,p).r;}
vec2 fusion(vec2 uv){ if(uM<=.001)return vec2(0.); if(uM>=.999)return vec2(1.,0.);
  float as=uR.x/uR.y; vec2 p=(uv-uFoyer)*vec2(as,1.);
  float n=bruit(p*.42+uTemps*.006)*.62+bruit(p*1.3-uTemps*.01)*.28+bruit(p*4.1)*.10, d=length(p*vec2(1.,.8))+(n-.5)*1.15, f=uM*(as+.95)-.42;
  return vec2(smoothstep(f+.045,f-.045,d),exp(-abs(d-f)*26.)*smoothstep(0.,.08,uM)*smoothstep(1.,.9,uM)); }
vec4 regne(vec2 uv){vec2 m=fusion(uv);return vec4(mix(un3(uDe),un3(uVers),m.x),m.y);}
vec3 duo(vec3 c,vec3 t){float l=dot(c,vec3(.3,.55,.15));return mix(t*l*1.5,mix(t,vec3(1.),.35),smoothstep(.25,1.1,l)*.8);}
vec3 teinter(vec3 c,vec2 uv){float m=fusion(uv).x;vec3 a=mix(c,duo(c,uTA.rgb),uTA.a),b=mix(c,duo(c,uTB.rgb),uTB.a);return mix(a,b,m);}`;
export function bruitFractal() {
  const N = 256, d = new Uint8Array(N * N * 4), G = {}, doux = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, h = (x, y, p, s) => { const k = `${s},${((x % p) + p) % p},${((y % p) + p) % p}`; return G[k] ??= Math.random(); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = .5, p = 4; for (let o = 0; o < 6; o++) { const u = x / N * p, w = y / N * p, i = Math.floor(u), j = Math.floor(w), f = doux(u - i), g = doux(w - j); v += a * mix(mix(h(i, j, p, o), h(i + 1, j, p, o), f), mix(h(i, j + 1, p, o), h(i + 1, j + 1, p, o), f), g); a *= .5; p *= 2; } const q = (y * N + x) * 4; d[q] = d[q + 1] = d[q + 2] = Math.min(1, Math.max(0, (v - .5) * 1.7 + .5)) * 255; d[q + 3] = 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/* Mise au point : flou d'objectif selon la profondeur, pour les gros plans */
export function objectif() {
  const u = { tC: { value: null }, tD: { value: null }, uR: U.uR, uF: { value: 0 }, uPl: { value: new T.Vector3() } };
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D tC,tD;uniform vec2 uR;uniform float uF;uniform vec3 uPl;
float coc(vec2 p){float z=texture2D(tD,p).r;float d=uPl.x*uPl.y/(uPl.y-z*(uPl.y-uPl.x));return clamp((abs(d-uPl.z)-.35)/4.5,0.,1.);}
void main(){vec4 s=texture2D(tC,v);float c0=coc(v),w0=1.;vec4 a=s;float an=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)*6.283;
 for(int i=1;i<30;i++){float r=sqrt(float(i)/29.),t=float(i)*2.39996+an*.35;vec2 p=v+vec2(cos(t),sin(t))*r*uF*vec2(uR.y/uR.x,1.);float w=smoothstep(r-.16,r+.06,max(coc(p),.0));w=max(w,smoothstep(r-.16,r+.06,c0)*.85);a+=texture2D(tC,p)*w;w0+=w;}
 a/=w0;gl_FragColor=vec4(a.rgb/max(a.a,.001),a.a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb*=gl_FragColor.a;}` })); m.frustumCulled = false; const s = new T.Scene(); s.add(m); return { s, u };
}
/* Une image redimensionnée et recadrée, prête pour la carte graphique. t reste vide tant qu'elle n'est pas arrivée. */
export function vignette(url, w, h, zoom = 1) {
  const v = { t: null }, i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.src = url;
  v.fini = i.decode().then(() => { const c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.max(w / i.naturalWidth, h / i.naturalHeight) * zoom; c.width = w; c.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(i, (w - i.naturalWidth * k) / 2, (h - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; v.t = t; }).catch(() => console.warn('image absente', url)); return v;
}
/* Une image à son format d'origine, réduite à `max` pixels de large au plus. r : largeur / hauteur */
export function photo(url, max) {
  const v = { t: null, r: 0 }, i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.src = url;
  v.fini = i.decode().then(() => { const c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.min(1, max / i.naturalWidth); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; v.r = i.naturalWidth / i.naturalHeight; v.t = t; }).catch(() => console.warn('image absente', url)); return v;
}
