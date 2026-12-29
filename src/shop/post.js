import { GLSL3, HalfFloatType, LinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RGBAFormat, Scene, Vector2, Vector3, WebGLRenderTarget, AdditiveBlending, LinearMipmapLinearFilter } from 'three';

const quad = new Mesh(new PlaneGeometry(2, 2)), scene = new Scene().add(quad), cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const VS = 'precision highp float; in vec3 position; out vec2 uv; void main() { uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
export const pass = (fragment, uniforms, blending = NoBlending) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VS, fragmentShader: 'precision highp float; precision highp int; in vec2 uv; out vec4 o;\n' + fragment, uniforms, depthTest: false, depthWrite: false, blending });
export function draw(gl, material, target = null) { quad.material = material; gl.setRenderTarget(target); gl.render(scene, cam); }
export const target = (w, h, o = {}) => new WebGLRenderTarget(w, h, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });

const UN = 'vec3 un(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), 1e-3); }';
export class Post {
  constructor(samples = 4) {
    this.size = new Vector2(); this.main = target(4, 4, { depthBuffer: true, samples }); this.mirror = target(4, 4, { depthBuffer: true, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }); this.levels = [];
    this.first = pass(`uniform sampler2D t; uniform vec2 e; ${UN} vec3 s(float x, float y) { vec3 c = un(texture(t, uv + vec2(x, y) * e).rgb); return min(c, vec3(24.)); } void main() { vec3 a = s(-1., -1.), b = s(1., -1.), c = s(-1., 1.), d = s(1., 1.), m = s(0., 0.); vec3 k = (a + b + c + d) * .125 + m * .5; o = vec4(k, 1.); }`, { t: { value: null }, e: { value: new Vector2() } });
    this.down = pass(`uniform sampler2D t; uniform vec2 e; vec3 s(float x, float y) { return texture(t, uv + vec2(x, y) * e).rgb; } void main() { vec3 c = s(0., 0.) * .125 + (s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.)) * .03125 + (s(-2., 0.) + s(2., 0.) + s(0., -2.) + s(0., 2.)) * .0625 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .125; o = vec4(c, 1.); }`, { t: { value: null }, e: { value: new Vector2() } });
    this.up = pass(`uniform sampler2D t, u; uniform vec2 e; uniform float k; vec3 s(float x, float y) { return texture(t, uv + vec2(x, y) * e).rgb; } void main() { vec3 c = (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.) + 2. * (s(-1., 0.) + s(1., 0.) + s(0., -1.) + s(0., 1.)) + 4. * s(0., 0.)) / 16.; o = vec4(mix(texture(u, uv).rgb, c, k), 1.); }`, { t: { value: null }, u: { value: null }, e: { value: new Vector2() }, k: { value: .6 } });
    this.calm = new Vector3();   // 文字後面放糊：從畫面左邊幾成開始、多寬變到最糊、多糊
    this.last = pass(`uniform sampler2D t, b, q; uniform vec3 calm; uniform vec2 res; uniform float time, exposure, bloom, fade, vig; ${UN}
      float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      // ACES（Hill 近似），肩部柔一點，亮處不會死白
      vec3 aces(vec3 c) { c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
      vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main() { vec3 c = un(texture(t, uv).rgb), g = texture(b, uv).rgb; float m = calm.z * smoothstep(calm.x, calm.x + calm.y, uv.x); if (m > 0.) c = mix(c, texture(q, uv).rgb, m); c = mix(c, g, bloom); vec2 z = (uv - .5) * vec2(min(res.x / res.y, 1.6), 1.); float v = 1. - vig * smoothstep(.25, 1.05, length(z)); c *= v * exposure * fade;
        c = aces(c); c = srgb(c); float l = dot(c, vec3(.3, .59, .11)); c = mix(c, c * vec3(.985, 1.0, 1.0) + vec3(.004, .006, .006), 1. - l); 
        float n = h(gl_FragCoord.xy + fract(time * 13.7) * 311.) + h(gl_FragCoord.xy * 1.37 + fract(time * 7.1) * 173.) - 1.; c += n * (.016 * (1. - l * .6) + .5 / 255.); o = vec4(c, 1.); }`,
      { t: { value: null }, b: { value: null }, q: { value: null }, calm: { value: this.calm }, res: { value: this.size }, time: { value: 0 }, exposure: { value: 1.12 }, bloom: { value: .11 }, fade: { value: 1 }, vig: { value: .55 } });
  }
  resize(w, h) {
    this.size.set(w, h); this.main.setSize(w, h); this.mirror.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); this.soft?.dispose(); this.soft = target(Math.max(2, w >> 1), Math.max(2, h >> 1)); this.levels.forEach(l => l.forEach(t => t.dispose())); this.levels = []; let x = w >> 1, y = h >> 1;
    while (this.levels.length < 6 && Math.min(x, y) > 8) { this.levels.push([target(x, y), target(x, y)]); x >>= 1; y >>= 1; }
  }
  finish(gl, time, out = null) {
    const L = this.levels, set = (m, t, w, h) => { m.uniforms.t.value = t.texture; m.uniforms.e.value.set(1 / w, 1 / h); };
    set(this.first, this.main, this.size.x, this.size.y); draw(gl, this.first, L[0][0]); for (let i = 1; i < L.length; i++) { const p = L[i - 1][0]; set(this.down, p, p.width, p.height); draw(gl, this.down, L[i][0]); }
    let below = L.at(-1)[0]; for (let i = L.length - 2; i >= 0; i--) { set(this.up, below, below.width, below.height); this.up.uniforms.u.value = L[i][0].texture; draw(gl, this.up, L[i][1]); below = L[i][1]; }
    if (this.calm.z > 0 && L.length > 3) { const K = this.up.uniforms.k, k = K.value, p = L[1][0]; K.value = 1; set(this.up, p, p.width, p.height); this.up.uniforms.u.value = p.texture; draw(gl, this.up, this.soft); K.value = k; }   // 淺淺的失焦就好，太糊會像蓋了一層霧
    const u = this.last.uniforms; u.q.value = this.soft.texture; u.t.value = this.main.texture; u.b.value = below.texture; u.time.value = time; draw(gl, this.last, out);
  }
}
