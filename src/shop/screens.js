// 螢幕畫面：一支八格的影片給遠看，一支清楚的給正面那台。每次換格順便算平均顏色與模糊圖。
import { ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, Texture, UnsignedByteType } from 'three';
import { draw, pass, target } from './post.js';

const LIN = 'vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }';
export class Screens {
  constructor() {
    // 先抄進一張有縮圖層級的，遠處的螢幕才不會閃
    this.sheet = target(1920, 720, { type: UnsignedByteType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 4 }); this.copy = pass('uniform sampler2D t; void main() { o = vec4(texture(t, uv).rgb, 1.); }', { t: { value: null } });
    this.soft = [target(160, 60), target(160, 60)]; this.glow = target(8, 1);
    this.shrink = pass(`uniform sampler2D t; ${LIN} void main() { vec2 e = vec2(1. / 640., 1. / 240.); vec3 c = vec3(0); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 p = vec2(uv.x, 1. - uv.y) + (vec2(x, y) - 1.5) * e; c += lin(texture(t, p).rgb); } o = vec4(c / 16., 1.); }`, { t: { value: null } });
    this.blur = pass(`uniform sampler2D t; uniform vec2 d; void main() { vec2 cell = floor(uv * vec2(4., 2.)); vec2 lo = (cell + vec2(.5 / 40., .5 / 30.)) / vec2(4., 2.), hi = (cell + 1. - vec2(.5 / 40., .5 / 30.)) / vec2(4., 2.); vec3 c = vec3(0); float w = 0.; for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) / 9.); c += texture(t, clamp(uv + d * float(i), lo, hi)).rgb * k; w += k; } o = vec4(c / w, 1.); }`, { t: { value: null }, d: { value: null } });
    this.mean = pass(`uniform sampler2D t; uniform float on[8]; uniform float gain; void main() { int i = int(gl_FragCoord.x); vec2 cell = vec2(i & 3, 1 - (i >> 2)); vec3 c = vec3(0); for (int y = 0; y < 6; y++) for (int x = 0; x < 8; x++) c += texture(t, (cell + (vec2(x, y) + .5) / vec2(8., 6.)) / vec2(4., 2.)).rgb; o = vec4(c / 48. * on[i] * gain, 1.); }`, { t: { value: null }, on: { value: new Array(8).fill(1) }, gain: { value: 1 } });
  }
  static texture(source) { const t = new Texture(source); t.flipY = false; t.colorSpace = NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true; return t; }
  update(gl, atlas, on) {
    this.copy.uniforms.t.value = atlas; draw(gl, this.copy, this.sheet); this.shrink.uniforms.t.value = this.sheet.texture; draw(gl, this.shrink, this.soft[0]);
    for (const [a, b, d] of [[0, 1, [1 / 160, 0]], [1, 0, [0, 1 / 60]]]) { this.blur.uniforms.t.value = this.soft[a].texture; this.blur.uniforms.d.value = d; draw(gl, this.blur, this.soft[b]); }
    this.mean.uniforms.t.value = this.soft[0].texture; this.mean.uniforms.on.value = on; draw(gl, this.mean, this.glow);
  }
}
