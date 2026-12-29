// 所有材質共用的著色片段。單位跟烤光照時一樣：1.0 = 白紙在一般亮度下的樣子。
import { TUBES } from '../scene/room.js';
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265
uniform vec3 uEye; uniform float uTime, uPower, uLamp;          // uPower：日光燈；uLamp：招牌與燈箱。0 關 1 開
uniform samplerCube uEnv, uEnvOff; uniform vec3 uEnvPos, uEnvLo, uEnvHi;   // 日光燈開著、關著時的四周
uniform sampler2D uGlow;                                        // 每台螢幕現在的平均顏色（8×1）
uniform sampler2D uSoft;                                        // 八個螢幕的模糊小圖（4×2 格）
uniform vec4 uTubeA[${TUBES.length}]; uniform vec4 uTubeB[${TUBES.length}];                 // 日光燈兩端
uniform sampler2D uDetail;
uniform vec3 uTubeL; 
#define TUBE uTubeL
float max3(vec3 v) { return max(v.x, max(v.y, v.z)); }
float lum(vec3 v) { return dot(v, vec3(.2126, .7152, .0722)); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 glowOf(int i) { return i < 0 || i > 7 ? vec3(0) : texelFetch(uGlow, ivec2(i, 0), 0).rgb; }
// 彎得比一個像素還急的地方把反光放糊，亮點才不會閃
float calm(vec3 n, float rough) { vec3 a = dFdx(n), b = dFdy(n); float a2 = rough * rough; return sqrt(sqrt(clamp(a2 * a2 + min(.9 * (dot(a, a) + dot(b, b)), .5), 0., 1.))); }
vec3 pack3(vec3 c) { return c / (1. + max3(c)); }               // 先壓亮再進抗鋸齒，亮邊才不會鋸齒
vec3 fres(vec3 f0, float c, float rough) { return f0 + (max(vec3(1. - rough), f0) - f0) * pow(1. - clamp(c, 0., 1.), 5.); }
// 視差修正的環境反射
vec3 envAt(vec3 p, vec3 r, float rough) {
  vec3 a = (uEnvHi - p) / r, b = (uEnvLo - p) / r, m = max(a, b); float t = min(m.x, min(m.y, m.z)); vec3 d = p + r * t - uEnvPos;
  vec3 c = textureLod(uEnv, d, rough * 6.5).rgb, k = textureLod(uEnvOff, d, rough * 6.5).rgb; return mix(k / max(1. - max3(k), .04), c / max(1. - max3(c), .04), uPower);
}
// 光照圖：日光燈一張、其餘一張。立方根編碼
vec3 cube(vec3 c) { return c * c * c; }
// 燈管的倒影：離反射方向最近的那一點。rough 是粗糙度
vec3 tubesAt(vec3 p, vec3 r, float rough) {
  float a = rough * rough, s = 0.;
  for (int i = 0; i < ${TUBES.length}; i++) {
    vec3 A = uTubeA[i].xyz - p, D = uTubeB[i].xyz - uTubeA[i].xyz; float rd = dot(r, D), t = clamp((dot(r, A) * rd - dot(A, D)) / (dot(D, D) - rd * rd + 1e-6), 0., 1.);
    vec3 L = A + D * t; float along = dot(L, r); if (along <= 0.) continue; float dist = length(L), off = length(along * r - L) / dist, rad = .0135 / dist, w = a * 1.15 + 6e-4;
    float x = max(0., off - rad) / w; s += uTubeA[i].w * rad / (rad + w * 1.3) / ((1. + x * x) * (1. + x * x));
  }
  return TUBE * s * uPower;
}
`;
// 某一台的螢幕反射到機身上：把反射線打到螢幕那片平面
export const SCREEN_REFLECT = /* glsl */`
uniform vec3 uTubeC, uFaceN, uFaceU; uniform vec2 uTubeS;
vec3 screenAt(vec3 q, vec3 r, float rough, int inst) {          // q 是機台自己的座標
  float d = dot(r, uFaceN); if (d >= -1e-3) return vec3(0); float t = dot(uTubeC - q, uFaceN) / d; if (t <= 0.) return vec3(0);
  vec3 h = q + r * t - uTubeC; vec2 s = vec2(h.x, dot(h, uFaceU)) / uTubeS; float blur = .012 + rough * rough * t * 2.2 / uTubeS.y;
  vec2 e = smoothstep(vec2(1. + blur), vec2(1. - blur), abs(s)); vec2 c = clamp(s * .5 + .5, .04, .96); 
  vec2 cell = vec2(inst & 3, 1 - (inst >> 2)); return texture(uSoft, (cell + c) / vec2(4, 2)).rgb * e.x * e.y;
}
`;

// 光照圖平滑內插（三次 B 樣條，四次取樣）
export const SMOOTH = /* glsl */`
vec3 LM(sampler2D t, vec2 uv) { vec2 s = vec2(textureSize(t, 0)), p = uv * s - .5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f; vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3; vec2 h0 = (i - .5 + w1 / g0) / s, h1 = (i + 1.5 + w3 / g1) / s;
  return g0.y * (g0.x * texture(t, vec2(h0.x, h0.y)).rgb + g1.x * texture(t, vec2(h1.x, h0.y)).rgb) + g1.y * (g0.x * texture(t, vec2(h0.x, h1.y)).rgb + g1.x * texture(t, vec2(h1.x, h1.y)).rgb); }
`;
