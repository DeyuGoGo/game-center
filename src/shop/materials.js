import { GLSL3, ShaderMaterial, Vector2, Vector3, Vector4, DataTexture, FloatType, RGBAFormat, NearestFilter, DoubleSide, FrontSide } from 'three';
import { COMMON, SCREEN_REFLECT, SMOOTH } from './glsl.js';
import { ALBEDO } from '../scene/colors.js';
import { CAB, CUTS, MARKS, TUBE, faceNormal, faceUp } from '../scene/cab.js';
import { TUBES, ROOM, STREET, MOTO } from '../scene/room.js';
import { LAST, STOOLS } from '../scene/layout.js';
import LIGHT from '../scene/light.json'; import PANELS from '../scene/panel.json';

// 粗糙度、金屬、細節強度、清漆
const FEEL = { 0: [.34, 0, 1, 0], 1: [.24, 0, .5, 0], 2: [.36, 0, .6, 0], 3: [.12, 1, .4, 0], 4: [.62, 0, .5, 0], 5: [.9, 0, 0, 0], 6: [.38, 1, .8, 0], 7: [.12, 0, .2, 0], 8: [.26, 0, .4, 0], 9: [.26, 0, .4, 0], 10: [.26, 0, .4, 0], 11: [.26, 0, .4, 0], 12: [.12, 0, .3, 0], 15: [.14, 0, .2, 0], 16: [.5, 0, .5, 0], 17: [.22, 0, .3, 0], 18: [.95, 0, 0, 0], 20: [.40, 0, 1, 0], 21: [.40, 0, 1, 0], 22: [.5, .4, .8, 0], 23: [.24, 0, .2, 0], 24: [.24, 0, .2, 0], 25: [.24, 0, .2, 0], 26: [.58, 0, .8, 0],
  33: [.27, 0, 1, 0], 34: [.75, 0, .7, 0], 35: [.3, 0, .8, 0], 36: [.95, 0, .4, 0], 37: [.9, 0, .4, 0], 38: [.45, 0, .8, 0], 40: [.35, 0, .5, 0], 41: [.3, 0, .6, 0], 43: [.42, 1, .8, 0], 46: [.55, 0, .3, 0], 47: [.4, 0, .9, 0], 48: [.5, 0, .8, 0], 49: [.8, 0, .5, 0], 50: [.5, 0, .4, 0], 51: [.3, 1, .4, 0], 53: [.5, 1, .5, 0], 54: [.6, 0, .2, 0], 55: [.34, 1, .5, 0], 56: [.12, 0, .2, 0], 57: [.5, 0, .3, 0], 58: [.8, 0, .3, 0], 59: [.3, 0, .3, 0], 60: [.3, 0, .2, 0] };
function table() { const d = new Float32Array(64 * 2 * 4); for (let i = 0; i < 64; i++) { d.set([...ALBEDO[i], 1], i * 4); d.set(FEEL[i] ?? [.6, 0, .4, 0], (64 + i) * 4); } const t = new DataTexture(d, 64, 2, RGBAFormat, FloatType); t.magFilter = t.minFilter = NearestFilter; t.needsUpdate = true; return t; }

export const shared = {
  uEye: { value: new Vector3() }, uTime: { value: 0 }, uPower: { value: 1 }, uLamp: { value: 1 }, uEnv: { value: null }, uEnvOff: { value: null }, uEnvPos: { value: new Vector3(LAST / 2, 1.3, 2.4) }, uEnvLo: { value: new Vector3(ROOM.x0, 0, 0) }, uEnvHi: { value: new Vector3(ROOM.x1, ROOM.h, ROOM.d) },
  uGlow: { value: null }, uSoft: { value: null }, uDetail: { value: null }, uTubeA: { value: TUBES.map(t => new Vector4(t.x, t.y, t.z0, t.e)) }, uTubeB: { value: TUBES.map(t => new Vector4(t.x, t.y, t.z1, 0)) },
  uTable: { value: table() }, uPalette: { value: null }, uTubeC: { value: new Vector3(...TUBE.center) }, uFaceN: { value: new Vector3(...faceNormal) }, uFaceU: { value: new Vector3(...faceUp) }, uTubeS: { value: new Vector2(CAB.tube.w / 2, CAB.tube.h / 2) },
  uTubeL: { value: new Vector3(...LIGHT.tube.tint).multiplyScalar(LIGHT.tube.power) }, uFlip: { value: 0 }, uCapture: { value: 0 }, uStreetGain: { value: 1.35 }, uGlowGain: { value: 7 }, uMarquee: { value: 4.6 }, uSign: { value: 1.9 }, uLit: { value: new Array(8).fill(1) }, uClock: { value: new Vector3() }, uGo: { value: new Array(8).fill(0) }
};
const mat = (vertex, fragment, uniforms = {}, more = {}) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms: { ...shared, ...uniforms }, ...more });

const VERT = (cabs, extra = '') => /* glsl */`
precision highp float; precision highp int;
uniform vec3 uLo, uSpan; uniform vec2 uUv; uniform sampler2D uTable, uPalette;
in vec4 pos4; in vec2 uv1; ${cabs ? 'in float inst; uniform float uGo[8];' : ''}
out vec3 vP, vN; out vec2 vUv; centroid out vec2 vL; flat out vec4 vA, vB; flat out int vI, vM; out vec3 vQ; ${extra}
void main() {
  int m = int(pos4.w * 65535. + .5), part = m >> 6; m &= 63; vec3 q = pos4.xyz * uSpan + uLo; vQ = q; vM = m; vec3 p = q; vN = normal; vUv = uv * uUv.y + uUv.x; vL = uv1;
  vA = texelFetch(uTable, ivec2(m, 0), 0); vB = texelFetch(uTable, ivec2(m, 1), 0); vI = 0;
  ${cabs ? `int i = part > 0 ? part - 1 : int(inst + .5); vI = i;   // 控制零件自己帶著是哪一台
  p.x += float(i); vL = (vec2(i & 3, i >> 2) + uv1) / vec2(4, 2); if (m == 11 && q.z < .735 && q.y - .742 - .09629 * (.905 - q.z) > .0065) p.y -= .0032 * clamp((uGo[i] - 1.) * 2., 0., 1.);   // 按下「開始玩」，START 跟著壓下去
  if (m >= 7 && m <= 11) vA.rgb = texelFetch(uPalette, ivec2(m - 7, i), 0).rgb; else if (m == 0) vA.rgb *= texelFetch(uPalette, ivec2(5, i), 0).rgb;` : ''}
  vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

// 機身上的細縫：照每個像素蓋到多寬來算深淺，遠看會淡掉
const n = x => { const t = String(+x.toFixed(6)); return t.includes('.') ? t : t + '.'; }, [FY, FZ, SLOPE] = CUTS.slope, Q = CUTS.seam, V = CUTS.front;
const CUT = /* glsl */`
float slit(float d, float w, float f) { return clamp((min(d + f * .5, w * .5) - max(d - f * .5, -w * .5)) / f, 0., 1.); }
float span(float x, float a, float b, float f) { return clamp((min(x + f * .5, b) - max(x - f * .5, a)) / f, 0., 1.); }
float bars(float u, float k, float f) { float a = u - f * .5, b = u + f * .5; return clamp((floor(b) * k + min(fract(b), k) - floor(a) * k - min(fract(a), k)) / f, 0., 1.); }
vec2 door(vec2 p, vec4 r, float c, vec2 f) { vec2 q = abs(p - r.xy) - r.zw + c; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - c; return vec2(slit(d - ${n(CUTS.gap / 2)}, ${n(CUTS.gap)}, q.x > q.y ? f.x : f.y), d > 0. ? exp(-d / .007) : 0.); }
vec2 cuts(vec3 q, vec3 an, vec3 f) { // 縫的深淺、旁邊的陰影
  vec2 c = vec2(0); if (an.x > .7) { float s = clamp((q.y - ${n(Q.y0)}) / ${n(Q.y1 - Q.y0)}, 0., 1.), d = q.z - (${n(FZ)} - (q.y - ${n(FY)}) * ${n(SLOPE)} - ${n(Q.off)} + ${n(Q.amp)} * sin(s * PI)); c.x = slit(d, ${n(Q.w)}, f.z + f.y * ${n(SLOPE)}) * span(q.y, ${n(Q.y0)}, ${n(Q.y1)}, f.y);
    ${CUTS.side.map(([a, b, z]) => `c.x = max(c.x, bars((${n(z)} - q.z) / .014, .43, f.z / .014) * span(q.z, ${n(z - .122)}, ${n(z)}, f.z) * span(q.y, ${n(a)}, ${n(b)}, f.y));`).join('\n    ')} }
  else if (q.y < .47 && an.z > .7) { ${CUTS.doors.map(([x, y, w, h, r]) => `c = max(c, door(q.xy, vec4(${n(x)}, ${n(y)}, ${n(w / 2)}, ${n(h / 2)}), ${n(r)}, f.xy));`).join(' ')}
    c.x = max(c.x, bars((q.x - ${n(V.x)}) / ${n(V.step)}, .41, f.x / ${n(V.step)}) * span(q.x, ${n(V.x)}, ${n(V.x + V.n * V.step - .006)}, f.x) * span(q.y, ${n(V.y0)}, ${n(V.y1)}, f.y)); }
  return c;
}`;

const SEATS = `const int SEAT = ${STOOLS.length}; const vec2 STOOL[SEAT] = vec2[SEAT](${STOOLS.map(s => `vec2(${n(s.x)}, ${n(s.z)})`).join(', ')});`;   // 椅子在哪
// ── 機身與椅子、牆、管線：不透光的東西都走這裡 ──
const BODY = cabs => /* glsl */`${COMMON}${SCREEN_REFLECT}${cabs ? CUT + '\n' : ''}${cabs ? '#define LM(t, u) texture(t, u).rgb' : SMOOTH}
${cabs ? `const vec4 START[${PANELS.length}] = vec4[${PANELS.length}](${PANELS.map(l => { const x = l.filter(p => p[0] === 'start').map(p => p[1]); return `vec4(${n(x[0])}, ${n(x[1] ?? x[0])}, 0., 0.)`; }).join(', ')});` : SEATS}
uniform sampler2D uLight, uWarm, uGlow0, uGlow1, uGlow2; uniform float uFlip, uGlowGain; uniform sampler2D uCards, uPosters, uSticker, uWear, uMarks, uLegend; uniform vec4 uMarkAt[${MARKS.length * 2}]; uniform vec3 uClock; uniform float uGo[8];
in vec3 vP, vN, vQ; in vec2 vUv; centroid in vec2 vL; flat in vec4 vA, vB; flat in int vI, vM; out vec4 o;
vec3 bump(vec3 n, vec2 uv, float scale, float k) { vec2 e = vec2(1. / 1024., 0); float h = texture(uDetail, uv * scale).r, hx = texture(uDetail, uv * scale + e.xy).r, hy = texture(uDetail, uv * scale + e.yx).r; vec3 t = abs(n.y) > .8 ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0), n)), b = cross(n, t); return normalize(n - (t * (hx - h) + b * (hy - h)) * k); }
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP); float rough = vB.x, metal = vB.y; vec3 alb = vA.rgb; int m = vM;
  // 貼圖座標：依面向選一片平面
  vec3 an = abs(n); vec2 w = an.x > .7 ? vQ.zy : an.y > .7 ? vQ.xz : vQ.xy; ${cabs ? 'w += float(vI) * vec2(.37, .61);' : ''}
  vec3 tb = cube(LM(uLight, vL)) * 4., st = tb * uPower + cube(LM(uWarm, vL)) * 2. * uLamp, gl = vec3(0);
  ${cabs ? `vec3 g0 = texture(uGlow0, vL).rgb; g0 *= g0 * g0; gl = g0.r * glowOf(vI - 1) + g0.g * glowOf(vI) + g0.b * glowOf(vI + 1);`
    : `vec3 g0 = LM(uGlow0, vL), g1 = LM(uGlow1, vL), g2 = LM(uGlow2, vL); g0 *= g0 * g0 * .25; g1 *= g1 * g1 * .25; g2 *= g2 * g2 * .25;
  gl = g0.r * glowOf(0) + g0.g * glowOf(1) + g0.b * glowOf(2) + g1.r * glowOf(3) + g1.g * glowOf(4) + g1.b * glowOf(5) + g2.r * glowOf(6) + g2.g * glowOf(7);`}
  vec3 light = st + gl * uGlowGain; float open = smoothstep(.0, .55, lum(tb));
  vec3 dt = texture(uDetail, w * 1.7).rgb, big = texture(uDetail, w * .31).rgb; float grime = (dt.g * .5 + big.g * .5 - .5) * 2.;
  float amt = vB.z, shut = 0.; ${cabs ? `vec3 fq = fwidth(vQ) + 1e-6; vec2 px = dFdx(vQ.xy), py = dFdy(vQ.xy);
  // 用久了的痕跡：門板的擦痕、檯面磨掉的印刷、前緣的燙痕
  bool dk = m == 2 || (m == 0 && an.y > .4 && vQ.y > .69 && vQ.z > .6); vec2 wu = dk ? (clamp(vec2((vQ.x + .345) / .69, (vQ.z - .64) / .285), .006, .994) + vec2(vI & 3, vI >> 2)) / vec2(4, 2) : vec2(w.x * 1.333 + .5, clamp(1. - vQ.y / .62, .01, .99));
  vec3 wr = texture(uWear, wu).rgb * (dk ? vec3(0, 1, 1) : vec3(m == 0 && vQ.y < .6 && an.y < .7 ? 1. : 0., 0, 0)); wr.b *= m == 0 ? smoothstep(.40, .82, an.y) : 0.;
  // 檯面的標籤、鍵帽上的字：1 是白膠帶、0 是黑字、.5 沒東西
  float ink = (texture(uLegend, (clamp(vec2((vQ.x + .345) / .69, (vQ.z - .64) / .285), .004, .996) + vec2(vI & 1, vI >> 1)) / vec2(2, 4)).r * 2. - 1.) * step(.6, an.y) * step(.66, vQ.y) * step(.64, vQ.z);` : ''}
  ${cabs ? `if (m == 0) { // 奶油色塑膠：泛黃、手垢、細刮痕
    alb *= 1. + grime * .05 * vec3(1., 1.1, 1.35); rough += grime * .09; n = bump(n, w, 1.9, .10); float low = smoothstep(.26, .04, vQ.y); alb *= mix(vec3(1), vec3(.42, .37, .30), low * (.25 + .75 * big.g)); alb = mix(alb, alb * vec3(.80, .76, .70), dt.b * .4); vec2 ct = cuts(vQ, an, fq); alb *= (1. - ct.x * .93) * (1. - ct.y * .28); shut = ct.x; alb *= mix(vec3(1), vec3(.34, .32, .30), wr.r * .9); rough += wr.r * .12;
    // 手垢：手掌靠的前緣、投幣口旁邊
    { float dirt = dk ? wr.g * smoothstep(.40, .82, an.y) : 0., cloud = smoothstep(.25, .85, big.g + (dt.g - .5) * .25); dirt = max(dirt, smoothstep(.650, .725, vQ.y) * smoothstep(.80, .86, vQ.z) * (.12 + cloud * .30)); if (an.z > .7) { vec2 q = vQ.xy - vec2(.176, .372); dirt = max(dirt, exp(-dot(q, q) / .0028) * (.3 + .7 * dt.g)); } alb *= mix(vec3(1), vec3(.62, .52, .38), min(dirt, 1.) * .72); }
    if (an.z > .4) for (int k = 0; k < 2; k++) { vec4 d = uMarkAt[vI * 2 + k]; vec2 q = vQ.xy - d.xy, e = vec2(d.z, d.w), g = vec2(-d.w, d.z), t = vec2(dot(q, e), -dot(q, g)) + .5; if (dot(e, e) < 1. || min(t.x, t.y) < 0. || max(t.x, t.y) > 1.) continue;
      vec2 at = (vec2((vI * 2 + k) & 3, (vI * 2 + k) >> 2) + t) / 4., gx = vec2(dot(px, e), -dot(px, g)) / 4., gy = vec2(dot(py, e), -dot(py, g)) / 4.; vec4 s = textureGrad(uMarks, at, gx, gy); float rim = textureLod(uMarks, at - vec2(0, .0012), 3.).a; alb *= 1. - rim * (1. - s.a) * .5; alb = mix(alb, s.rgb * s.rgb * (1. - dt.b * .3), s.a); rough = mix(rough, d.x * e.x > 9. ? .3 : .42, s.a); } }
  else if (m == 2) { vec2 g = vQ.xz * 95.; g.x += mod(floor(g.y), 2.) * .5; vec2 f = fract(g) - .5; float fw = fwidth(g.x) + fwidth(g.y); float dotp = (1. - smoothstep(.13 - fw * .5, .13 + fw * .5, length(f))) * smoothstep(.9, .3, fw);
    // 手磨的地方：先磨掉印的點，再磨到露出鐵。邊緣照細紋破開
    float rub = wr.g + ((texture(uDetail, w * 5.1).r - .5) * .34 + (dt.r - .5) * .26) * smoothstep(.05, .30, wr.g), worn = smoothstep(.14, .50, rub), bare = smoothstep(.70, .74, rub);
    alb = mix(alb, vec3(.20, .21, .23), dotp * .55 * step(.8, n.y) * (1. - worn)); alb = mix(alb, vec3(.040, .040, .043), worn * .8); rough += grime * .08 - dt.b * .05 + worn * .06; alb = mix(alb, vec3(.34, .33, .31) * (1. - dt.b * .3), bare); metal = mix(metal, .92, bare); rough = mix(rough, .34 + dt.r * .14, bare);
    float tape = smoothstep(.12, .75, ink), word = smoothstep(-.12, -.7, ink); alb = mix(mix(alb, vec3(.018), word), vec3(.62, .60, .53) * (1. - dt.b * .3 - wr.g * .25), tape); rough = mix(rough, .42, max(tape, word)); metal *= 1. - max(tape, word); }
  else if (m >= 8 && m <= 11) { alb *= 1. + grime * .05; alb = mix(alb, vec3(.018), smoothstep(-.12, -.7, ink)); rough += grime * .06; }
  else if (m == 7 && vQ.y - .742 - .09629 * (.905 - vQ.z) < .034) { // 軌跡球：大理石紋，才看得出是一顆會滾的球
    vec3 q = vQ * 80. + float(vI) * 3.1; for (int k = 0; k < 4; k++) q += .72 * sin(q.yzx * 1.35 + float(k) * vec3(1.7, 2.6, .8)); float t = sin(q.x * 1.25 + q.y * .5) * .5 + .5; alb = mix(alb, vec3(.80, .79, .74), .85 * smoothstep(.74, .93, t)); alb *= 1. - .48 * smoothstep(.34, .06, t); }
  else if (m == 15) { alb = texture(uCards, (vec2(vUv.x, 1. - vUv.y) + vec2(0, float(vI))) / vec2(1, 8)).rgb; }
  else if (m == 16) { alb = texture(uSticker, vec2(vUv.x, 1. - vUv.y)).rgb; }
  else if (m == 6) { rough += grime * .08 + dt.b * .08; }
  else if (m == 18) { alb = vec3(.0015); shut = 1.; }
  else if (m == 3) { rough += grime * .03; }
  else rough += grime * .05 * amt;
  if (wr.b > .02) { alb = mix(alb, mix(alb * vec3(.62, .40, .19), vec3(.026, .017, .012), smoothstep(.42, .86, wr.b)), smoothstep(.02, .55, wr.b)); rough = mix(rough, .6, min(wr.b * 2., 1.)); }`
    : `if (m == 33 || m == 35) { n = bump(n, w, .55, .05); n = bump(n, w, 2.3, .012); alb *= 1. + grime * .055; rough += grime * .07; float low = smoothstep(.5, .0, vP.y); alb *= mix(vec3(1), vec3(.70, .70, .66), low * (.35 + .65 * big.g)); }
  else if (m == 34 || m == 36 || m == 37) { n = bump(n, w, .9, .10); alb *= 1. + grime * .06 * vec3(1., 1.08, 1.25); }
  else if (m == 56) { vec2 c = vec2(fract(vUv.x * 2.), clamp((vUv.y - .5) * 4., 0., 1.)); vec4 q = textureLod(uMarks, (vec2(3, 3) + vec2(c.x, 1. - c.y)) / 4., 1.); alb = mix(alb, q.rgb * q.rgb, q.a * step(.5, vUv.y) * step(vUv.y, .75)); }
  else if (m == 46) { vec4 q = texture(uPosters, vec2(vUv.x, 1. - vUv.y)); alb = q.rgb; }
  else if (m >= 23 && m <= 25) { // 膠帶：半透明，底下的紙和牆看得到
    float k = vUv.x * 8., i = floor(k), u = fract(k) * 2. - .5, top = i > 6.5 && vUv.y < .5 ? .2928 : 1.; vec3 under = u > 0. && u < 1. && vUv.y > 0. && vUv.y < top ? texture(uPosters, vec2((i + u) / 8., 1. - vUv.y)).rgb : alb; alb = mix(under, vec3(.70, .63, .45), .34); }
  else if (m == 54) { // 時鐘：指針跟現在時間一樣
    vec2 q = vUv - .5; float r = length(q), a = atan(q.x, q.y), px = fwidth(r) + 1e-5; vec3 ink = vec3(.03, .032, .035); alb = vec3(.80, .78, .70);
    float h12 = a / 6.2831853 * 12., m60 = h12 * 5., tick = max(smoothstep(.012 + px, .012 - px, abs(fract(h12 + .5) - .5) / 12. * 6.2831853 * r) * step(.375, r) * step(r, .44), smoothstep(.004 + px, .004 - px, abs(fract(m60 + .5) - .5) / 60. * 6.2831853 * r) * step(.41, r) * step(r, .44)); alb = mix(alb, ink, tick);
    vec2 A = vec2(sin(uClock.x), cos(uClock.x)), B = vec2(sin(uClock.y), cos(uClock.y)), C = vec2(sin(uClock.z), cos(uClock.z));
    float ha = max(abs(q.x * A.y - q.y * A.x) - .013, max(-dot(q, A) - .05, dot(q, A) - .25)), mi = max(abs(q.x * B.y - q.y * B.x) - .009, max(-dot(q, B) - .06, dot(q, B) - .37)), se = max(abs(q.x * C.y - q.y * C.x) - .0035, max(-dot(q, C) - .09, dot(q, C) - .39));
    alb = mix(alb, ink, smoothstep(px, -px, min(ha, mi))); alb = mix(alb, vec3(.62, .05, .03), smoothstep(px, -px, min(se, r - .018))); }
  else if (m == 20 || m == 21) { n = bump(n, w, 3.2, .16); rough += grime * .10;
    // 坐久的椅面：中間退色、沒那麼亮、有點凹凸；邊緣積灰。第一張裂了一道，露出海綿
    { vec2 s = vec2(9); int id = 0; for (int i = 0; i < SEAT; i++) { vec2 e = vP.xz - STOOL[i]; if (dot(e, e) < dot(s, s)) { s = e; id = i; } } float r = length(s) + (big.g - .5) * .03, sat = smoothstep(.150, .035, r) * smoothstep(.440, .456, vP.y); n = bump(n, w + float(id) * .37, .8, .10 + .22 * sat);
      alb *= 1. + sat * (.22 + grime * .5); alb = mix(alb, vec3(dot(alb, vec3(.33))) * 1.15, sat * .16); rough += sat * .13; alb *= 1. - .35 * smoothstep(.445, .40, vP.y) * (.4 + .6 * dt.g);
      if (id == 0 && vP.y > .44) { vec2 q = vec2(s.x * .82 + s.y * .57, s.y * .82 - s.x * .57) - vec2(.052, .018); q.y += .0045 * sin(q.x * 85.) + (dt.r - .5) * .004; float g = .0046 * (1. - q.x * q.x / .00130), e = abs(q.y) - g, hole = smoothstep(.0005, -.0005, e) * step(0., g); alb = mix(alb, mix(vec3(.30, .17, .055), vec3(.62, .43, .17), smoothstep(0., -.003, e)) * (.6 + .8 * dt.g), hole); alb *= 1. - .5 * smoothstep(.004, 0., abs(e)) * (1. - hole) * step(-.002, g); rough = mix(rough, .95, hole); } }
    // 坐破的地方貼了布膠帶
    if (vP.y > .43) { ${[[2, .034, .52, .125], [2, -.006, .40, .142], [4, .01, 1.1, .14]].map(([i, off, a, l]) => `{ vec2 q = vP.xz - vec2(${n(STOOLS[i].x + off)}, ${n(STOOLS[i].z)}); q = vec2(q.x * ${n(Math.cos(a))} + q.y * ${n(Math.sin(a))}, q.y * ${n(Math.cos(a))} - q.x * ${n(Math.sin(a))}); float e = max(abs(q.x) - .024, abs(q.y + (dt.r - .5) * .004) - ${n(l)}), k = smoothstep(.0008, -.0008, e); alb = mix(alb, ${i === 4 ? 'vec3(.20, .21, .215)' : 'vec3(.20, .128, .062)'} * (1. + grime * .16) * (1. - .45 * smoothstep(-.0035, 0., e)), k); rough = mix(rough, .34 + dt.b * .1, k); n = normalize(mix(n, bump(vec3(0, 1, 0), q * 1.7, 5., .3), k * .35)); }`).join('\n      ')} } }
  else { rough += grime * .10 * amt; alb *= 1. + grime * .05 * amt; }
  // 門框橫桿的底面：遠看不到一個像素，會變成一條虛線，遠了就當成正面來算
  if (m == 43 && n.y < -.5) { float k = smoothstep(3., 9., length(uEye - vP)); n = normalize(mix(n, vec3(-1, 0, 0), k)); open = max(open, k); }`}
  rough = calm(normalize(vN), clamp(rough, .06, 1.)); vec3 f0 = mix(vec3(.045), alb, metal); vec3 dif = alb * (1. - metal);
  rough = max(rough, uFlip * .34); vec3 r = reflect(-v, n); ${cabs ? '' : 'if (m == 6 && abs(n.y) < .5) r = normalize(r + vec3(0, .34, 0));'} float nv = max(dot(n, v), 1e-3); vec3 F = fres(f0, nv, rough); float occ = mix(mix(.12, .55, metal), 1., open);
  vec3 spec = envAt(vP, r, rough) + tubesAt(vP, r, rough);
  spec *= occ * (1. - shut);
  ${cabs ? 'spec += screenAt(vQ, r, rough, vI) * (m == 1 ? 12.5 : 4.5);' : ''}
  ${cabs ? `float go = uGo[vI]; vec3 bulb = vec3(1., .84, .56) * go; if (go > .001) { vec4 s = START[vI]; float d = min(dot(vQ - vec3(s.x, .761, .7202), vQ - vec3(s.x, .761, .7202)), dot(vQ - vec3(s.y, .761, .7202), vQ - vec3(s.y, .761, .7202))); light += bulb * .9 * exp(-d / .0011); }` : ''}
  vec3 c = dif * light + spec * F; ${cabs ? 'if (m == 11 && vQ.z < .735) c += bulb * 1.15 * smoothstep(.0052, .0064, vQ.y - .742 - .09629 * (.905 - vQ.z));   // START 鈕裡的燈' : ''} ${cabs ? '' : 'if (m == 51) c = alb * light * 1.2 + spec * F;'}
  o = vec4(pack3(c), vP.y);
}`;

// ── 地板：磨石子、銅條、會糊的倒影 ──
const FLOOR = /* glsl */`${COMMON}${SMOOTH}
${SEATS}
uniform sampler2D uLight, uWarm, uGlow0, uGlow1, uGlow2, uStone, uFloor, uMirror; uniform vec2 uRes; uniform float uGlowGain, uMirrorOn, uShine;
in vec3 vP, vN, vQ; in vec2 vUv; centroid in vec2 vL; flat in vec4 vA, vB; flat in int vI, vM; out vec4 o;
vec3 unpack3(vec3 c) { return c / max(1. - max3(c), 1e-3); }
void main() {
  vec3 v = normalize(uEye - vP); vec2 w = vP.xz; vec3 st = cube(LM(uLight, vL)) * 4. * uPower + cube(LM(uWarm, vL)) * 2. * uLamp;
  vec3 g0 = LM(uGlow0, vL), g1 = LM(uGlow1, vL), g2 = LM(uGlow2, vL); g0 *= g0 * g0 * .25; g1 *= g1 * g1 * .25; g2 *= g2 * g2 * .25;
  vec3 gl = g0.r * glowOf(0) + g0.g * glowOf(1) + g0.b * glowOf(2) + g1.r * glowOf(3) + g1.g * glowOf(4) + g1.b * glowOf(5) + g2.r * glowOf(6) + g2.g * glowOf(7);
  vec3 stone = texture(uStone, w / 1.2 + vec2(.13, .31)).rgb; stone = pow(stone, vec3(2.2)); vec3 dt = texture(uDetail, w * .83).rgb, big = texture(uDetail, w * .17).rgb;
  // 銅條：1.2 公尺一格
  vec2 q = abs(fract((w + vec2(.35, .28)) / 1.2) - .5) * 1.2, d = .6 - q, fw = fwidth(w) + 1e-5; vec2 ln = smoothstep(.0028 + fw, vec2(.0028), d), sh = smoothstep(.0048 + fw * 1.5, vec2(.0036), d); float brass = max(ln.x, ln.y), edge = max(sh.x, sh.y);
  float grime = (big.g - .5) * 1.4 + (dt.g - .5) * .6; stone *= 1. + grime * .16; stone = mix(stone, stone * .35, edge * (1. - brass)); 
  vec3 alb = mix(stone, vec3(.36, .235, .085), brass); float rough = .13 + grime * .05 + brass * .12 + dt.b * .05;
  // 走道中間踩久了發霧；凳子前後拖出來的刮痕
  float worn = clamp(exp(-(w.y - 2.02) * (w.y - 2.02) / .42) * (.15 + big.g * 1.1) + (big.b - .35) * .5, 0., 1.), by = 0.; for (int i = 0; i < SEAT; i++) { vec2 e = w - STOOL[i]; by = max(by, exp(-dot(e * vec2(1., .62), e * vec2(1., .62)) / .055)); }
  float drag = smoothstep(.60, .86, texture(uDetail, vec2(w.x * 3.1, w.y * .23) + .37).g) * by + smoothstep(.72, .92, texture(uDetail, vec2(w.x * .21 + w.y * .09, w.y * 2.6 - w.x * .7)).g) * worn * .7; drag *= .55 + .6 * dt.g;
  rough += worn * .11 + drag * .16; alb = mix(alb, alb * 1.25 + .006, worn * .6); alb *= 1. - drag * .45; float gloss = (1. - worn * .46) * (1. - drag * .55);
  // 膠痕、刮痕、拖把痕、口香糖：黑亮的石面上，髒的地方是霧的
  vec3 mk = texture(uFloor, vec2(w.x / 6., (w.y - .4) / 4.)).rgb; rough += mk.r * .18 + mk.g * .10; alb = mix(alb, alb * 1.15 + .005, min(mk.g, 1.)); alb = mix(alb, alb * .5 + vec3(.0115, .0110, .0100), mk.r * .9); gloss *= (1. - mk.r * .62) * (1. - mk.g * .46);
  alb = mix(alb, vec3(.036, .034, .032) * (.7 + .6 * dt.g), mk.b); rough = mix(rough, .62, mk.b); gloss *= 1. - mk.b * .92;
  // 倒影：東西離地越高越糊；石面有一點起伏
  vec2 uv = gl_FragCoord.xy / uRes; uv.x = 1. - uv.x; vec2 e = vec2(1. / 1024., 0); vec2 wob = vec2(texture(uDetail, w * .42 + e.xy).r - texture(uDetail, w * .42).r, texture(uDetail, w * .42 + e.yx).r - texture(uDetail, w * .42).r);
  float dist = length(uEye - vP); uv += wob * vec2(.018, .05) / (1. + dist * .3);
  // 糊的程度看倒影裡的東西離地多高；看過去越平，倒影拉得越長
  float h = textureLod(uMirror, uv, 3.).a, wide = h * rough * uRes.y * .115 / (1. + dist * .22) + 1.5, tall = wide * clamp(.62 / max(v.y, .12), 1., 4.5), lod = clamp(log2(max(wide * .8, tall * .30)), 0., 6.); vec3 m = vec3(0); float ws = 0.;
  float jit = hash(gl_FragCoord.xy); for (int i = 0; i < 11; i++) { float y = (float(i) + jit) / 11. * 2. - 1., x = fract(jit * 7.13 + float(i) * .618) * 2. - 1., k = exp(-2.2 * y * y); vec2 off = vec2(x * wide * sqrt(1. - y * y * .8), y * tall) / uRes; m += unpack3(min(textureLod(uMirror, uv + off, lod).rgb, vec3(.985))) * k; ws += k; }
  m /= ws; vec3 f0 = mix(vec3(.085), vec3(.62, .42, .17), brass); vec3 F = fres(f0, max(dot(v, vec3(0, 1, 0)), 1e-3), rough);
  vec3 c = alb * (st + gl * uGlowGain) * (1. - brass * .6) + m * F * uMirrorOn * uShine * gloss * (1. - edge * .5 + brass * .5);
  o = vec4(pack3(c), 0.);
}`;

// ── 映像管 ──
const CRT = /* glsl */`${COMMON}
#define LM(t, u) texture(t, u).rgb
uniform vec4 uCrt; uniform float uTrue; uniform sampler2D uAtlas, uClear; uniform vec4 uCell[8]; uniform int uFocus; uniform float uClearMix; uniform sampler2D uLight, uWarm; uniform float uOn[8]; uniform float uGain; uniform float uFlip; uniform sampler2D uNoise;
in vec3 vP, vN, vQ; in vec2 vUv; centroid in vec2 vL; flat in vec4 vA, vB; flat in int vI, vM; out vec4 o;
vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
vec3 pic(vec2 uv, int i) { vec2 cell = vec2(i & 3, i >> 2), w = fwidth(uv) * .6; vec2 c = clamp(uv, max(w, .004), 1. - max(w, .004)); vec3 a = texture(uAtlas, (cell + vec2(c.x, 1. - c.y)) / vec2(4, 2)).rgb; if (i == uFocus) a = mix(a, texture(uClear, vec2(c.x, 1. - c.y)).rgb, uClearMix); return lin(a); }
// 把 post.js 的色調曲線倒著算：走近時螢幕照遊戲原本的明暗與顏色顯示，亮的地方不會糊成一片白
vec3 untone(vec3 y) { y = clamp(mat3(.64304, .05927, .00596, .31119, .93144, .06393, .04578, .00929, .93012) * y, 0., .96); vec3 a = .983729 * y - 1., b = .432951 * y - .0245786, c = .238081 * y + .00009; return max(mat3(1.76474, -.14703, -.03634, -.67578, 1.16025, -.16244, -.08896, -.01322, 1.19877) * ((-b - sqrt(b * b - 4. * a * c)) / (2. * a)), 0.); }
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP); vec2 uv = vUv; vec2 z = uv * 2. - 1.; 
  vec2 s = z * (1.012 + .030 * z.yx * z.yx) * .5 + .5; float edge = smoothstep(0., .006, min(min(s.x, 1. - s.x), min(s.y, 1. - s.y)));
  // 電子束打出來的畫面左右會糊一點
  vec2 hb = vec2(.0012, 0.); vec3 c = pic(s, vI) * .5 + (pic(s - hb, vI) + pic(s + hb, vI)) * .25, soft = texture(uSoft, (vec2(vI & 3, 1 - (vI >> 2)) + clamp(uv, .04, .96)) / vec2(4, 2)).rgb;
  // 掃描線：一條至少要有四個像素才畫；不夠就換成一半的條數，再不夠就不畫，走動時才不會出現水波紋
  float fy = fwidth(s.y) * 240., k1 = smoothstep(.385, .25, fy), k2 = smoothstep(.77, .50, fy) * (1. - k1), beam = cos(s.y * 1507.96447) * k1 + cos(s.y * 753.982237) * k2; float bright = clamp(lum(c), 0., 1.); c *= 1. + beam * uCrt.x * (1. - bright * .5);
  float lx = s.x * 640., fx = fwidth(lx), kx = smoothstep(.42, .22, fx); vec3 mask = clamp(1.5 - abs(fract(lx + vec3(0., .333, .667)) * 3. - 1.5) , 0., 1.) * 1.5; c *= mix(vec3(1), mix(vec3(.72), vec3(1.28), mask), kx * .7);
  vec3 wide = (c * .86 + soft * uCrt.y) * uGain / (1. + 1.5 * max(lum(glowOf(vI)) - .16, 0.)); c = mix(wide, untone(pow(c * .92 + soft * .10, vec3(.86)) * .90), uTrue);
  float vig = 1. - dot(z * z, z * z) * .17 - .20 * smoothstep(.95, 1.38, length(z)); c *= vig * edge * uOn[vI];
  c += (hash(uv * 911. + fract(uTime * 7.)) - .5) * .006 * uOn[vI];
  vec3 st = cube(LM(uLight, vL)) * 4. * uPower + cube(LM(uWarm, vL)) * 2. * uLamp; vec3 glass = vec3(.90, 1., .98) * uCrt.z * st;   // 沒亮的地方看得到管面的灰
  vec3 r = reflect(-v, n); float nv = max(dot(n, v), 1e-3); vec3 F = fres(vec3(.042), nv, .05);
  vec3 spec = envAt(vP, r, .10) + min(tubesAt(vP, r, .10) * uCrt.w, vec3(14.));
  o = vec4(pack3(c + glass + spec * F), vP.y);
}`;

// ── 自己會亮的東西：燈箱片、招牌、燈管 ──
const LIT = /* glsl */`${COMMON}
uniform sampler2D uArt, uSignArt, uStreet, uMoto; uniform float uStreetGain; uniform float uFlip, uMarquee, uSign, uCapture, uLit[8];
in vec3 vP, vN, vQ; in vec2 vUv; centroid in vec2 vL; flat in vec4 vA, vB; flat in int vI, vM; out vec4 o;
vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n); float nv = max(dot(n, v), 1e-3); vec3 c;
  if (vM == 14) { vec3 a = lin(texture(uArt, (vec2(vUv.x, 1. - vUv.y) + vec2(0, float(vI))) / vec2(1, 8)).rgb); vec2 z = vUv * 2. - 1.; float back = 1.16 - .30 * z.y * z.y - .16 * smoothstep(.72, 1., abs(z.x)); c = a * vec3(1., .93, .80) * back * uMarquee * uLamp * uLit[vI]; }
  else if (vM == 42) { vec3 a = lin(texture(uSignArt, vec2(vUv.x, 1. - vUv.y)).rgb); vec2 z = vUv * 2. - 1.; float t1 = exp(-pow((z.y - .42) * 2.6, 2.)), t2 = exp(-pow((z.y + .42) * 2.6, 2.)); float back = .56 + .36 * max(t1, t2) - .20 * smoothstep(.62, 1., abs(z.x)); c = a * vec3(1., .95, .87) * back * uSign * uLamp; }
  else if (vM == 39) { // 燈管：新舊不一，用久的兩頭會黑
    float e = 1., best = 9.; for (int i = 0; i < ${TUBES.length}; i++) { float d = abs(uTubeA[i].x - vP.x); if (d < best) { best = d; e = uTubeA[i].w; } } float z = min(vP.z - ${n(TUBES[0].z0)}, ${n(TUBES[0].z1)} - vP.z); e *= 1. - (1.25 - e) * .9 * smoothstep(.07 + (1. - e) * .14, .0, z);
    c = vec3(.93, 1., .96) * mix(26., 1.2, uCapture) * uPower * e; o = vec4(pack3(c), vP.y); return; }
  else { // 門外：對街的房子直接貼照片；地面依遠近取照片的列，左右取「從眼睛看過去會接到對街哪裡」，濕地上的倒影才會一直對著看的人
    vec2 p; float d = ${n(STREET.far)} - uEye.x; if (n.x < -.5) p = vec2(vP.z, 598. - vP.y * 77.); else { float q = 1. / (vP.x - ${n(STREET.edge - 3)}); p = vec2(uEye.z + (vP.z - uEye.z) * d / (vP.x - uEye.x), q > .17422 ? 556. + 1400. * q : 800. - 1750. * (.17422 - q)); }
    p.x = 768. + (p.x + .55) * 77.; c = lin(texture(uStreet, (p - vec2(0, 20)) / vec2(1536, 1004)).rgb) * uStreetGain;
    // 停在門口的機車：立在人行道上的一片圖。地面在它前面的地方看到的是倒影
    const float S = ${n(MOTO.x)}, Z = ${n(MOTO.z)}, W = ${n(MOTO.w)}, H = ${n(MOTO.w * MOTO.ratio)}; vec3 ray = vP - uEye; float k = (S - vP.x) / ray.x; bool wet = k > 0.;
    vec2 u = wet ? vec2(vP.z + ray.z * k, -ray.y * k) : uEye.zy + ray.zy * (S - uEye.x) / ray.x; u = vec2((u.x - Z + W) / W, 1. - u.y / H); float on = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.);
    if (n.x > -.5) { float a = (vP.z - Z + W) / W; float d = vP.x - S; c *= 1. - (.55 * exp(-d * d / .11) + .40 * exp(-d * d / .006)) * smoothstep(.02, .14, a) * smoothstep(.97, .84, a); }
    vec4 m = wet ? textureLod(uMoto, u, 1.5 + (1. - u.y) * 5.) : texture(uMoto, u); m.a *= on; vec3 body = lin(m.rgb) * (uStreetGain + .5 * uPower);
    c = wet ? mix(c, c * .25 + body * .16, m.a * mix(.35, .85, u.y)) : mix(c, body, m.a); o = vec4(pack3(c), max(vP.y, 0.)); return; }
  c += (envAt(vP, r, .2) + min(tubesAt(vP, r, .22), vec3(20.))) * fres(vec3(.04), nv, .2);
  o = vec4(pack3(c), vP.y);
}`;

const GLASS = /* glsl */`${COMMON}
in vec3 vP, vN, vQ; in vec2 vUv; centroid in vec2 vL; flat in vec4 vA, vB; flat in int vI, vM; out vec4 o;
void main() { vec3 n = normalize(vN), v = normalize(uEye - vP); if (dot(n, v) < 0.) n = -n; float nv = max(dot(n, v), 1e-3); vec3 F = fres(vec3(.04), nv, .1); vec3 c = envAt(vP, reflect(-v, n), .15) * F + vec3(.010, .014, .013); o = vec4(pack3(c), .30 + F.x * .5); }`;

export function materials(tex, cabGeo, roomGeo) {
  const dec = g => ({ uLo: { value: g.userData.lo }, uSpan: { value: g.userData.span }, uUv: { value: new Vector2(...g.userData.uv) } });
  const c = dec(cabGeo), r = dec(roomGeo), glow = { uGlow0: { value: tex.glowRoom[0] }, uGlow1: { value: tex.glowRoom[1] }, uGlow2: { value: tex.glowRoom[2] } };
  const art = { uCards: { value: tex.cards }, uPosters: { value: tex.posters }, uSticker: { value: tex.sticker }, uWear: { value: tex.wear }, uLegend: { value: tex.legend }, uMarks: { value: tex.marks }, uMarkAt: { value: MARKS.flatMap(l => [0, 1].map(k => { const [x, y, s, a] = l[k] ?? [0, 0, 1, 0], t = a * Math.PI / 180; return l[k] ? new Vector4(x, y, Math.cos(t) / s, Math.sin(t) / s) : new Vector4(0, 0, 0, 0); })) } };
  return {
    cab: mat(VERT(true), BODY(true), { ...c, ...art, uLight: { value: tex.lightCab }, uWarm: { value: tex.warmCab }, uGlow0: { value: tex.glowCab }, uGlow1: { value: null }, uGlow2: { value: null }, uGlowGain: { value: 17 } }),
    crt: mat(VERT(true), CRT, { ...c, uCrt: { value: new Vector4(.26, .24, .055, .9) }, uLight: { value: tex.lightCab }, uWarm: { value: tex.warmCab }, uAtlas: { value: null }, uClear: { value: null }, uCell: { value: Array.from({ length: 8 }, () => new Vector4()) }, uFocus: { value: -1 }, uClearMix: { value: 0 }, uOn: { value: new Array(8).fill(1) }, uGain: { value: 2.3 }, uTrue: { value: .5 }, uNoise: { value: null } }),
    marquee: mat(VERT(true), LIT, { ...c, uArt: { value: tex.marquee }, uSignArt: { value: null }, uStreet: { value: null }, uMoto: { value: null } }),
    room: mat(VERT(false), BODY(false), { ...r, ...art, ...glow, uLight: { value: tex.lightRoom }, uWarm: { value: tex.warmRoom } }),
    lit: mat(VERT(false), LIT, { ...r, uArt: { value: null }, uSignArt: { value: tex.sign }, uStreet: { value: tex.street }, uMoto: { value: tex.moto } }),
    floor: mat(VERT(false), FLOOR, { ...r, ...glow, uLight: { value: tex.lightRoom }, uWarm: { value: tex.warmRoom }, uStone: { value: tex.stone }, uFloor: { value: tex.floor }, uMirror: { value: null }, uRes: { value: new Vector2() }, uMirrorOn: { value: 1 }, uShine: { value: 2.4 } }),
    glass: mat(VERT(false), GLASS, r, { transparent: true, depthWrite: false, side: DoubleSide })
  };
}
