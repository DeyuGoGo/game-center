// 女神：睡在圓台上的雲朵床。一整張 3D 質感的圖，用網格輕輕起伏，看得出來在呼吸。
import * as THREE from '../../vendor/three.module.min.js';
import { caster } from './light.js';
import { PLACED, SHADE, standing } from './cast.js';
import { ALTAR_TOP } from './land.js';
import { ORDER } from './stage.js';

export const BEHIND_BED = (x, z) => x > -4.4 && x < 4.4 && z < 2.9 && z > -5.5; // 站在床後面
const DIP = .1, BLEND = .22, SNAP = .03, SINK = { toss: .15, happy: .16, angry: .1, wake: .07 }, STIR = .055; // 換表情：先往下沉多久、兩張圖花多久淡入淡出（從下沉到一半開始）、沉多深（沒列的都是一點點）
// SNAP：有列的那幾張臉的位置差很多，慢慢淡會變成兩張臉疊在一起，所以沉到最底的那一下就換掉
const ROLL = { wind: .07, air: .36, end: 1.2, down: .16, tall: .15, flat: .25, lean: .16 }; // 翻身：縮多久、第幾秒趴回去、第幾秒停下來；縮多扁、拉多長、趴回去壓多扁、上半身甩多遠
const { cos, exp, min, PI, sin } = Math, mix = (a, b, k) => a + (b - a) * k;
const MIXED = SHADE.replace('uniform sampler2D tArt, tBump;', 'uniform sampler2D tArt, tBump, tArt2, tBump2; uniform float uMix;').replace('vec4 t=texture(tArt,uv);', 'vec4 t=texture(tArt,uv); if(uMix>0.){ vec4 b=texture(tArt2,uv); float w=mix(t.a,b.a,uMix); t=vec4(mix(t.rgb*t.a,b.rgb*b.a,uMix)/max(w,.001),w); }').replace('vec3 n=texture(tBump,uv).xyz*2.-1.;', 'vec3 n=texture(tBump,uv).xyz; if(uMix>0.) n=mix(n,texture(tBump2,uv).xyz,uMix); n=n*2.-1.;');
const SIZE = 6.5, FRONT_Z = 3.15, MOODS = ['sleep', 'frown', 'toss', 'happy', 'angry', 'dream', 'roll', 'wake'];
const WARP = `uniform vec4 uSpot, uBox; uniform float uBreath, uShake, uSink, uLean; vec2 bed(vec2 uv){ vec2 q=vec2(uBox.x+uv.x*uBox.z,uBox.y+uv.y*uBox.w); float b=sin(uBreath), quilt=exp(-dot((uv-vec2(.62,.52))*vec2(2.6,3.),(uv-vec2(.62,.52))*vec2(2.6,3.))), head=exp(-dot((uv-vec2(.27,.74))*vec2(4.6,3.8),(uv-vec2(.27,.74))*vec2(4.6,3.8)));
  q+=vec2(.004,.030)*quilt*b*uBox.w+vec2(-.002,.008)*head*sin(uBreath-.7)*uBox.w; float top=max(0.,uv.y-.24); q.x+=sin(uTime*38.)*uShake*uv.y+uLean*top*top*2.; q*=vec2(1.+uSink*.5,1.-uSink); return q*uSpot.w; }`;
const VERTEX = `${WARP} ${PLACED} out vec2 vUv; out vec3 vP; flat out vec4 vTone; flat out float vFlip,vGlow,vSize,vSeen; flat out vec3 vFoot, vLine; out float vH; void main(){ vFoot=uSpot.xyz; vLine=vec3(-99.,-99.,0.); vSeen=1.; vec2 q=bed(uv); vP=vec3(uSpot.x+q.x,uSpot.y+q.y*.55,uSpot.z-q.y*.45); vH=q.y+.5; vUv=vec2(uv.x,1.-uv.y); vTone=vec4(0.); vFlip=1.; vGlow=.12; vSize=uSpot.w*.6; gl_Position=placed(q,uSpot.xyz,uSpot.y,0.); }`;

export class Goddess {
  constructor(stage, loader) { this.stage = stage; this.loader = loader; this.breath = 0; this.shake = { value: 0 }; this.sink = { value: 0 }; this.tilt = { value: 0 }; }
  async load() {
    const info = await fetch('assets/units/goddess-sleep.json').then(r => r.json()), [, , w, h, ox, oy] = info.cells[0], k = 1 / info.height;
    const image = (file, srgb) => { const t = this.loader.load(file); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return { value: t }; };
    // 圖集右邊、下邊有留白，換算成只取這一格
    const [W, H] = info.size, g = new THREE.PlaneGeometry(1, 1, 26, 20), uv = g.attributes.uv; g.setAttribute('cell', new THREE.Float32BufferAttribute(Array.from({ length: uv.count }, (_, i) => [uv.getX(i) * w / W, (1 - uv.getY(i)) * h / H]).flat(), 2));
    this.faces = Object.fromEntries(MOODS.map(m => [m, [image(`assets/units/goddess-${m}.webp`, true).value, image(`assets/units/goddess-${m}-n.webp`, false).value]]));
    this.uniforms = { tArt: { value: this.faces.sleep[0] }, tBump: { value: this.faces.sleep[1] }, uSpot: { value: new THREE.Vector4(0, ALTAR_TOP, FRONT_Z, SIZE) }, uBox: { value: new THREE.Vector4(ox * k, -(oy + h) * k, w * k, h * k) }, uBreath: { value: 0 }, uShake: this.shake, uSink: this.sink, uLean: this.tilt, tArt2: { value: this.faces.sleep[0] }, tBump2: { value: this.faces.sleep[1] }, uMix: { value: 0 }, uKind: { value: new THREE.Vector2(0, 0) } };
    const fix = v => v.replace('vUv=vec2(uv.x,1.-uv.y)', 'vUv=cell').replace('uniform vec4 uSpot', 'in vec2 cell; uniform vec4 uSpot');
    const mesh = this.stage.add(new THREE.Mesh(g, standing(this.uniforms, fix(VERTEX), 0, MIXED)), { front: true }); mesh.renderOrder = ORDER.scene;
    this.stage.cast(mesh, caster({ uniforms: this.uniforms, vertex: `in vec2 cell; ${WARP} out vec2 vUv; void main(){ vec2 q=bed(uv); vUv=cell; gl_Position=projectionMatrix*viewMatrix*vec4(uSpot.x+q.x*.96,uSpot.y+max(0.,q.y)*.42,uSpot.z-.4-q.y*.72,1.); }`, fragment: 'in vec2 vUv; uniform sampler2D tArt; void main(){ if(texture(tArt,vUv).a<.5) discard; outC=vec4(1.); }' }));
  }
  // roll：這一下是翻身
  mood(name, roll = false) { if (!this.uniforms) return; if (!this.face) return this.wear(name); if (roll) { this.turn ??= { t: 0 }; if (!this.turn.roll) this.turn = { name, t: 0, roll: true }; return; } if (this.face !== name && (!this.turn || this.turn.done)) { this.turn = { name, t: 0, deep: SINK[name] ?? STIR, ...(SINK[name] ? { from: DIP - SNAP / 2, span: SNAP } : { from: DIP / 2, span: BLEND }) }; [this.uniforms.tArt2.value, this.uniforms.tBump2.value] = this.faces[name]; } } // 上一次還沒換完就先換完再說
  wear(name) { this.face = name; this.uniforms.uMix.value = 0; [this.uniforms.tArt.value, this.uniforms.tBump.value] = this.faces[name]; }
  rest() { this.face = this.turn = null; this.sink.value = this.tilt.value = 0; } // 換一局
  // 先沉下去，邊沉邊換圖，再彈起來晃兩下
  stir(dt) {
    const m = this.turn; if (!m) return; m.t += dt; if (m.roll) return this.rolling(m); const up = m.t - DIP;
    const mix = (m.t - m.from) / m.span; if (mix >= 1 && !m.done) { m.done = true; this.wear(m.name); } else if (!m.done) this.uniforms.uMix.value = Math.max(0, mix) ** 2 * (3 - 2 * Math.max(0, mix)); if (up >= 0 && !m.shook) { m.shook = true; this.shake.value = .05; }
    this.sink.value = up < 0 ? m.deep * Math.sin(m.t / DIP * Math.PI / 2) : m.deep * Math.exp(-up * 6.5) * Math.cos(up * 19); if (up > .8) { this.turn = null; this.sink.value = 0; }
  }
  // 翻身：縮一下，整個人翻起來、被子掀到天上，再啪一聲趴回去彈兩下。兩次換圖都在形狀最誇張的那一格，看不出接縫
  rolling(m) {
    const { t } = m, { wind, air, end, down, tall, flat, lean } = ROLL;
    if (t < wind) { const k = sin(t / wind * PI / 2); this.sink.value = down * k; this.tilt.value = -lean * .4 * k; return; }
    if (t < air) { if (this.face !== 'roll') this.wear('roll'); const k = (t - wind) / (air - wind); this.sink.value = mix(down, -tall, min(1, k * 3.2)) * (k < .32 ? 1 : 1 - (k - .32) * .9); this.tilt.value = lean * (sin(k * PI) * 1.1 - .4 * (1 - k)); return; }
    if (!m.done) { m.done = true; this.wear(m.name); this.shake.value = .07; }
    const p = t - air; this.sink.value = flat * exp(-p * 6) * cos(p * 18); this.tilt.value = lean * .35 * exp(-p * 7) * cos(p * 15); if (t > end) { this.turn = null; this.sink.value = this.tilt.value = 0; }
  }
  step(dt) { this.breath += dt * 1.55; if (this.uniforms) this.uniforms.uBreath.value = this.breath; this.stir(dt); this.shake.value *= Math.exp(-dt * 6); }
}
