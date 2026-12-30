import { take } from '../again.js';
import { CubeCamera, MeshBasicMaterial, CubeTexture, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoToneMapping, PerspectiveCamera, RGBAFormat, FloatType, NearestFilter, Scene, Vector3, WebGLCubeRenderTarget, WebGLRenderer, LinearSRGBColorSpace } from 'three';
import { geometry, texture } from './load.js';
import { materials, shared } from './materials.js';
import { Post } from './post.js';
import { CABS } from '../scene/layout.js';
import { Screens } from './screens.js';

const lin = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });

export class Shop {
  // games：每台的搖桿、按鈕、機身顏色
  constructor(canvas, { base = 'shop/', palette }) {
    this.canvas = canvas; this.base = base; this.gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.gl.toneMapping = NoToneMapping; this.gl.outputColorSpace = LinearSRGBColorSpace; this.gl.autoClear = false; this.gl.info.autoReset = true;
    this.camera = new PerspectiveCamera(35, 1, .05, 40); this.ghost = this.camera.clone(); this.scene = new Scene(); const g = this.gl.getContext(); this.post = new Post(Math.max(0, ...[...(g.getInternalformatParameter(g.RENDERBUFFER, g.RGBA16F, g.SAMPLES) ?? [])].filter(n => n <= 4))); this.screens = new Screens(); this.on = new Array(8).fill(1); this.time = 0;
    const d = new Float32Array(8 * 8 * 4); palette.forEach((row, i) => row.forEach((c, k) => d.set([...lin(c), 1], (i * 8 + k) * 4))); const t = new DataTexture(d, 8, 8, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; shared.uPalette.value = t;
  }
  async load(tick = () => {}) {
    const b = this.base, head = await (await take(b + 'shop.json')).json(); let done = 0; const jobs = [], add = p => { jobs.push(p); return p.then(v => { tick(++done / jobs.length); return v; }); };
    const aniso = Math.min(8, this.gl.capabilities.getMaxAnisotropy()), T = (n, o) => add(texture(`${b}${n}.webp`, o));
    const [cab, panel, room, lightCab, warmCab, glowCab, lightRoom, warmRoom, g0, g1, g2, stone, detail, marquee, cards, posters, sticker, sign, street, moto, wear, marks, legend, floor] = await Promise.all([add(geometry(b + 'cab.bin', head.cab, CABS)), add(geometry(b + 'panel.bin', head.panel)), add(geometry(b + 'room.bin', head.env)),
      T('light-cab'), T('warm-cab'), T('glow-cab'), T('light-room'), T('warm-room'), T('glow-room-0'), T('glow-room-1'), T('glow-room-2'), T('terrazzo', { repeat: true, mips: true, aniso }), T('detail', { repeat: true, mips: true, aniso: 4 }), T('marquee', { mips: true, aniso }), T('cards', { mips: true, aniso }), T('posters', { mips: true, aniso }), T('sticker', { mips: true }), T('sign', { mips: true, aniso }), T('street', { mips: true, aniso }), T('moto', { mips: true, aniso: 4 }), T('wear', { repeat: true, mips: true, aniso }), T('marks', { mips: true, aniso }), T('legend', { mips: true, aniso, one: true }), T('floor', { repeat: true, mips: true, aniso })]);
    const m = this.mat = materials({ lightCab, warmCab, glowCab, lightRoom, warmRoom, glowRoom: [g0, g1, g2], stone, marquee, cards, posters, sticker, sign, street, moto, wear, marks, legend, floor }, cab, room);
    shared.uDetail.value = detail; shared.uGlow.value = this.screens.glow.texture; shared.uSoft.value = this.screens.soft[0].texture;
    this.cabs = new Mesh(cab, [m.cab, m.crt, m.marquee]); this.panel = new Mesh(panel, [m.cab]); this.room = new Mesh(room, [m.room, m.lit, m.floor, m.glass]); for (const o of [this.cabs, this.panel, this.room]) { o.frustumCulled = false; o.matrixAutoUpdate = false; this.scene.add(o); }
    m.floor.uniforms.uMirror.value = this.post.mirror.texture; m.floor.uniforms.uRes.value = this.post.size;
  }
  setAtlas(t) { this.atlas = t; this.mat.crt.uniforms.uAtlas.value = this.screens.sheet.texture; if (!this.mat.crt.uniforms.uClear.value) this.mat.crt.uniforms.uClear.value = t; this.fresh = true; }
  resize(w, h, ratio) { this.gl.setPixelRatio(1); this.gl.setSize(Math.round(w * ratio), Math.round(h * ratio), false); this.post.resize(Math.round(w * ratio), Math.round(h * ratio)); this.camera.aspect = w / h; }

  // 環境反射：站在走道中間往六面拍，日光燈開著、關著各一組，之後調燈光就用兩組混
  capture() {
    const black = new CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 1; c.getContext('2d').fillRect(0, 0, 1, 1); return c; })); black.needsUpdate = true;
    const floor = this.mat.floor.uniforms, keep = shared.uPower.value, clear = this.gl.autoClear; shared.uEnv.value = shared.uEnvOff.value = black; shared.uEye.value.copy(shared.uEnvPos.value); floor.uMirrorOn.value = 0; shared.uCapture.value = 1; this.gl.autoClear = true;
    this.envRT = [1, 0].map(on => { const rt = new WebGLCubeRenderTarget(256, { type: HalfFloatType, format: RGBAFormat, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }), cam = new CubeCamera(.05, 40, rt); cam.position.copy(shared.uEnvPos.value); this.scene.add(cam); shared.uPower.value = on; cam.update(this.gl, this.scene); this.scene.remove(cam); return rt; });
    this.gl.autoClear = clear; floor.uMirrorOn.value = 1; shared.uCapture.value = 0; shared.uPower.value = keep; shared.uEnv.value = this.envRT[0].texture; shared.uEnvOff.value = this.envRT[1].texture;
  }
  // 地板倒影：把鏡頭翻到地板下面再拍一次
  reflect() {
    const c = this.camera, g = this.ghost, e = c.matrixWorld.elements, p = c.position; g.position.set(p.x, -p.y, p.z); g.up.set(e[4], -e[5], e[6]); g.lookAt(p.x - e[8], -p.y + e[9], p.z - e[10]); g.updateMatrixWorld(); g.projectionMatrix.copy(c.projectionMatrix); g.projectionMatrix.elements[8] *= -1; g.projectionMatrixInverse.copy(g.projectionMatrix).invert();
    shared.uEye.value.copy(g.position); shared.uFlip.value = 1; const mats = this.room.material; this.room.material = [mats[0], mats[1], this.hidden ??= new MeshBasicMaterial({ visible: false }), mats[3]]; this.gl.setRenderTarget(this.post.mirror); this.gl.clear(); this.gl.render(this.scene, g); this.room.material = mats; shared.uFlip.value = 0;
  }
  render(dt = 0) {
    const now = new Date(), sec = now.getSeconds(), min = now.getMinutes() + sec / 60, T = Math.PI * 2; shared.uClock.value.set((now.getHours() % 12 + min / 60) / 12 * T, min / 60 * T, sec / 60 * T);
    const gl = this.gl; this.time += dt; shared.uTime.value = this.time; const c = this.camera; c.updateMatrixWorld();
    if (this.fresh) { this.screens.update(gl, this.atlas, this.on); this.mat.crt.uniforms.uOn.value = this.on; this.fresh = false; }
    this.reflect(); shared.uEye.value.copy(c.position); gl.setRenderTarget(this.post.main); gl.setClearColor(0, 1); gl.clear(); gl.render(this.scene, c); this.post.finish(gl, this.time);
  }
}
