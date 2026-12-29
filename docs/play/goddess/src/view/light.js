// 全場共用的光：月亮、天空、夜燈、招式的閃光、影子、霧。地面、樹、水、角色都走同一套，看起來才像同一個世界。
import * as THREE from '../../vendor/three.module.min.js';

const LAMPS_MAX = 12, FLASHES = 10, KNEE = 1.3; // KNEE：好幾道閃光疊在同一個地方時，亮到這裡就慢慢壓住，地面才不會整片變白

function noiseTexture(n = 256) {
  const data = new Uint8Array(n * n * 4);
  let s = 90210;
  for (let i = 0; i < data.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; data[i] = s >>> 24; }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
const vec4s = n => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 1));
const colors = n => Array.from({ length: n }, () => new THREE.Vector3());

export const U = {
  uTime: { value: 0 }, uNoise: { value: noiseTexture() }, uWind: { value: new THREE.Vector3(.8, .3, 1) },
  uSun: { value: new THREE.Vector3(-.45, .78, -.42).normalize() }, uSunColor: { value: new THREE.Color(1, 1, 1) },
  uSky: { value: new THREE.Color() }, uEarth: { value: new THREE.Color() }, uRim: { value: new THREE.Color() },
  uFog: { value: new THREE.Color() }, uFogRange: { value: new THREE.Vector2(30, 62) }, uEye: { value: new THREE.Vector3() }, uFocus: { value: new THREE.Vector3() },
  uShadow: { value: null }, uShadowMatrix: { value: new THREE.Matrix4() },
  uLamp: { value: vec4s(LAMPS_MAX) }, uLampColor: { value: colors(LAMPS_MAX) },
  uFlash: { value: vec4s(FLASHES) }, uFlashColor: { value: colors(FLASHES) },
  uClip: { value: 0 }, // 畫倒影時，水面以下的東西不要
  uStep: { value: .0074 }, uPx: { value: 1 }, // 往鏡頭靠近一單位，深度差多少；畫面是 1080 高的幾倍（描邊的粗細用）
};

export const COMMON = /* glsl */`
precision highp float; precision highp sampler2DShadow;
uniform float uTime, uClip, uStep, uPx; uniform vec3 uWind, uSun, uSunColor, uSky, uEarth, uRim, uFog, uEye, uFocus; uniform vec2 uFogRange;
uniform sampler2D uNoise; uniform sampler2DShadow uShadow; uniform mat4 uShadowMatrix;
uniform vec4 uLamp[${LAMPS_MAX}]; uniform vec3 uLampColor[${LAMPS_MAX}]; uniform vec4 uFlash[${FLASHES}]; uniform vec3 uFlashColor[${FLASHES}];
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return textureLod(uNoise,(i+f+.5)/256.,0.).r; }
float fbm(vec2 p){ return noise(p)*.5+noise(p*2.03+7.1)*.27+noise(p*4.1+3.7)*.15+noise(p*8.3)*.08; }
// 風：整片吹過去的陣風加上細碎抖動
float gust(vec2 p){ return noise(p*.09-uTime*vec2(.42,.2))*1.5-.35+noise(p*.31-uTime*vec2(.9,.4))*.45; }
float cloudShade(vec2 p){ return mix(.78,1.,smoothstep(.34,.62,fbm(p*.035-uTime*.012))); }
float shadowAt(vec3 P, vec3 N){
  vec4 s=uShadowMatrix*vec4(P+N*.05,1.); vec3 c=s.xyz/s.w*.5+.5;
  if(c.x<.005||c.x>.995||c.y<.005||c.y>.995||c.z>1.) return 1.;
  float o=1./2048.,r=0.; c.z-=.0011;
  r+=texture(uShadow,c+vec3(-.9*o,-2.1*o,0)); r+=texture(uShadow,c+vec3(2.1*o,-.9*o,0));
  r+=texture(uShadow,c+vec3(.9*o,2.1*o,0)); r+=texture(uShadow,c+vec3(-2.1*o,.9*o,0)); r+=texture(uShadow,c)*1.4;
  return r/5.4;
}
// 太亮的往回收，但保留顏色：三個顏色一起縮，橘光照在雪地上才會是橘的，不會糊成一片白
vec3 tame(vec3 c, float k){ float m=max(c.r,max(c.g,c.b)); return m<=k ? c : c*((k+(m-k)/(1.+(m-k)/k))/m); }
// 夜燈與招式的光。wrap：背光面也吃到多少
vec3 lampLight(vec3 P, vec3 N, float wrap){
  vec3 c=vec3(0.);
  for(int i=0;i<${LAMPS_MAX};i++){ vec3 L=uLamp[i].xyz-P; float d=length(L), a=max(0.,1.-d/uLamp[i].w); if(a<=0.) continue; c+=uLampColor[i]*a*a*(wrap+(1.-wrap)*max(0.,dot(N,L/max(d,.01)))); }
  vec3 F=vec3(0.); for(int i=0;i<${FLASHES};i++){ vec3 L=uFlash[i].xyz-P; float d=length(L), a=max(0.,1.-d/uFlash[i].w); if(a<=0.) continue; F+=uFlashColor[i]*a*a*(wrap+(1.-wrap)*max(0.,dot(N,L/max(d,.01)))); }
  return c+tame(F,${KNEE});
}
vec3 foggy(vec3 c, vec3 P){ float f=smoothstep(uFogRange.x,uFogRange.y,length((P-uFocus)*vec3(1.,.4,1.15))); f=max(f,smoothstep(58.,74.,max(abs(P.x),abs(P.z)))*.9); return mix(c,uFog,f); }
// alb 顏色、N 法線、thru 透光（葉子）、wrap 柔化
vec3 lit(vec3 alb, vec3 N, vec3 P, float thru, float wrap){
  float sh=shadowAt(P,N), nl=(dot(N,uSun)+wrap)/(1.+wrap), d=clamp(nl,0.,1.); d=mix(d,max(d,.55),thru);
  vec3 c=alb*(uSunColor*d*sh*cloudShade(P.xz)+mix(uEarth,uSky,N.y*.5+.5));
  return c+tame(alb*lampLight(P,N,.4)*mix(vec3(.62,.80,1.18),vec3(1.),sh),.62); // 影子裡的燈光偏冷，不然夜裡的影子看起來像一塊咖啡色污漬
}
`;

export const OUT = 'layout(location=0) out vec4 outC;\n';
export function material({ uniforms = {}, vertex, fragment, ...rest }) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...uniforms }, vertexShader: COMMON + vertex, fragmentShader: COMMON + OUT + fragment, ...rest });
}
// 只寫深度，給影子用。
export function caster({ uniforms = {}, vertex, fragment = 'void main(){ outC=vec4(1.); }', ...rest }) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...uniforms }, vertexShader: COMMON + vertex, fragmentShader: 'precision highp float;\n' + OUT + fragment, side: THREE.DoubleSide, ...rest });
}

// ── 招式的閃光：會自己熄掉 ──
const flashes = Array.from({ length: FLASHES }, () => ({ t: 1, life: 0, power: 0 }));
export function flash(x, y, z, radius, [r, g, b], life = .35) {
  const slot = flashes.reduce((a, f) => f.life - f.t < a.life - a.t ? f : a);
  Object.assign(slot, { t: 0, life, x, y, z, radius, r, g, b });
}
export function stepFlashes(dt) {
  flashes.forEach((f, i) => {
    f.t += dt;
    const k = f.life > 0 ? Math.max(0, 1 - f.t / f.life) : 0, p = k * k;
    U.uFlash.value[i].set(f.x ?? 0, f.y ?? 0, f.z ?? 0, f.radius ?? 1); U.uFlashColor.value[i].set((f.r ?? 0) * p, (f.g ?? 0) * p, (f.b ?? 0) * p);
  });
}
