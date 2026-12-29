// 特效的底層：很多小圖片，各自飛、轉、變大、變淡。三張圖集：fx（4×4 灰階）、fx2（5×4 灰階）、paint（畫好的彩色零件）。
// 分三批：貼在地上的在人之前畫，永遠蓋不到腳；其他的在人之後畫；打在自己身上的最後畫（自己會再描一次在特效上面，早畫的會被蓋掉）。
import * as THREE from '../../vendor/three.module.min.js';
import { Herd } from './herd.js';
import { SLOPE_GL, layOn, surface } from './land.js';
import { material } from './light.js';
import { ORDER, PITCH, STAND } from './stage.js';
import { SLOPE } from './screen.js';
import { isSheet, sheetRect } from './fx-names.js';

const MAX = 1800, STRUCK = 240, LOW = .35; // STRUCK：打在自己身上的最多同時幾張；LOW：離地多高以內算貼地
const PILE = { from: 95, to: 185, x: 16, z: 12, most: 120, calm: 9 }; // 畫面上的光疊到多少開始收斂、多少收到底；離鏡頭中心多遠以內才算；一張圖最多算多大；多快跟上
let told = false;
// 只要有一張圖的位置或大小算壞了（不是數字），總量就會壞掉，而且之後每一格都壞。當成沒有，並且說出來
const sound = v => { if (Number.isFinite(v)) return v; if (!told) { told = true; console.error('有一張特效的位置或大小不是數字'); } return 0; };
// 冷光（icy）：同一張圖，本來就白的地方還是白的，有顏色的地方全部換成藍白電光。金色的雷和藍色的雷就不用畫兩份
const ICE = [.07, .30, 1], ICY = 4, cool = c => { const top = Math.max(...c), k = (Math.min(...c) / top) ** 2; return ICE.map(v => top * (v + (1 - v) * k)); };
export const chill = (c, icy) => icy ? cool(c) : c;
const RISE = Math.cos(PITCH), WIDE = 1.1, GLARE = .55; // 多大的圖才算會蓋住人；疊了多濃算完全蓋住
export const FX = { glow: 0, streak: 1, ring: 2, bubble: 3, arc: 4, star: 5, torn: 6, seal: 7, shard: 8, splash: 9, cloud: 10, twinkle: 11, comet: 12, swirl: 13, burst: 14, eye: 15 };
export const FX2 = { slash: 20, claws: 21, boom: 22, crack: 23, bolt: 24, geyser: 25, dot: 26, flare: 27, puff: 28, smoke: 29, wisp: 30, mist: 31, vortex: 32, jet: 33, spike: 34, crown: 35, serpent: 36, sun: 37, spray: 38, fog: 39 };
export const MODE = { face: 0, flat: 1, fly: 3, rise: 4 }; // 面向鏡頭、平貼地面、沿著飛的方向拉長、腳底貼地往上長

// aSize.z：怎麼擺，再加 8 是沿著斜坡貼（台階、池邊；跟 marks.js 一樣，先鋪大一點的板子，每個像素再算自己落在地上哪裡）。面向鏡頭的圖整張一樣遠，不會跟人的立牌交叉
const VERTEX = `in vec4 aAt, aSize, aTint, aRect, aMore; out vec2 vUv; out vec4 vTint; flat out vec4 vMore, vAt, vRect; flat out vec2 vHalf; flat out float vSloped; out vec3 vP; out float vBack;
void main(){ float mode=mod(aSize.z,8.); vSloped=floor(aSize.z/8.); vHalf=aSize.xy; vRect=aRect; vAt=vec4(aAt.xz,cos(aAt.w),sin(aAt.w)); vec2 q=position.xy*(vSloped>.5?abs(aSize.xy)+3.8:aSize.xy); float c=cos(aAt.w), s=sin(aAt.w); vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c); vec3 p=aAt.xyz, w; vec3 cu=normalize(cross(normalize(uEye-uFocus),vec3(1.,0.,0.))); bool flat_=mode>.5&&mode<1.5;
  if(mode<.5) w=p+vec3(r.x,0.,0.)+cu*r.y;
  else if(flat_) w=p+vec3(r.x,0.,r.y);
  else if(mode>3.5){ float up=q.y+.42*aSize.y; w=p+vec3(q.x,0.,0.)+(uClip>.5?vec3(0.,up*${STAND.toFixed(3)},0.):cu*up); }
  else { vec3 v=aMore.yzw, d=normalize(v+vec3(1e-4,0.,0.)), side=normalize(cross(d,uEye-p)); w=p+d*q.x+side*q.y; }
  vP=w; vUv=mix(aRect.xy,aRect.zw,vec2(position.x+.5,.5-position.y)); vTint=aTint; vMore=vec4(aSize.w,aMore.x,mode>2.5&&mode<3.5?vec2(0.):aMore.yz); mat4 M=projectionMatrix*viewMatrix; gl_Position=M*vec4(w,1.); vBack=flat_&&aMore.w>0.?(w.z-p.z)/aSize.y*4.4:9.;
  if(flat_&&aMore.w>0.){ vec4 G=M*vec4(p.x,p.y-aMore.w,p.z+.4*aSize.y,1.); gl_Position.z=G.z/G.w*gl_Position.w; }
  if(mode<.5||mode>3.5){ vec4 F=M*vec4(p,1.); gl_Position.z=F.z/F.w*gl_Position.w; } }`; // 直立的圖整張一樣遠：要嘛整張在人前面，要嘛整張在後面，不會被切出一條橫線。浮在半空的圈：整圈用最前緣的地面決定前後，只畫前半圈，往後慢慢淡掉，才不會被人或樹切出一條直線
const FRAGMENT = `in vec2 vUv; in vec4 vTint; flat in vec4 vMore, vAt, vRect; flat in vec2 vHalf; flat in float vSloped; in vec3 vP; in float vBack; uniform sampler2D tFx, tFx2, tPaint, tSheet; uniform float uPile; ${SLOPE_GL}
void main(){ if(uClip>.5&&vP.y<0.) discard; vec2 uv=vUv; if(vSloped>.5){ vec3 G=onSlope(vP); vec2 g=G.xz-vAt.xy, l=vec2(g.x*vAt.z+g.y*vAt.w,g.y*vAt.z-g.x*vAt.w)/vHalf; if(max(abs(l.x),abs(l.y))>.5) discard; uv=mix(vRect.xy,vRect.zw,vec2(l.x+.5,.5-l.y)); } vec4 c; if(vMore.x<.5){ vec4 t=texture(tFx,uv); c=vec4(t.rgb,t.a); } else if(vMore.x<1.5){ float v=texture(tFx2,uv).r; c=vec4(vec3(1.),v); } else if(vMore.x<2.5) c=texture(tPaint,uv); else { vec3 s=texture(tSheet,uv).rgb; float m=max(s.r,max(s.g,s.b)); vec3 v=s/max(m,.001); if(vMore.x>3.5) v=mix(vec3(${ICE.map(c => c.toFixed(2))}),vec3(1.),smoothstep(.25,.85,min(v.r,min(v.g,v.b)))); c=vec4(v,m*smoothstep(.02,.15,m)); } if(vBack<8.) c.a*=smoothstep(-.35,.30,vBack); // 大圖的黑底有一點髒，太暗的不要
  if(vMore.z>0.){ float u=atan(uv.x-.16,(uv.y-.5)*vMore.w)/3.1416, head=vMore.z*1.75, tail=head-.85; c.a*=smoothstep(head,head-.10,u)*smoothstep(tail-.35,tail+.25,u); } // 刀光從一頭掃到另一頭，尾巴慢慢淡掉
  float a=c.a*vTint.a; if(a<.003) discard; vec3 rgb=c.rgb*vTint.rgb; outC=vec4(rgb*a*(1.-.34*uPile),a*(1.-vMore.y*(1.-.7*uPile))); }`; // uPile：疊太多時不再往上加亮，改成蓋掉後面的，顏色才留得住
const FIELDS = { aAt: 4, aSize: 4, aTint: 4, aRect: 4, aMore: 4 };

export class Vfx {
  constructor(stage, loader) {
    const load = (file, color) => { const t = loader.load(file); t.flipY = false; t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; return { value: t }; };
    const uniforms = this.uniforms = { tFx: load('assets/fx/fx.png'), tFx2: load('assets/fx/fx2.webp'), tPaint: load('assets/fx/paint.webp', true), tSheet: load('assets/fx/sheets.webp', true), uPile: { value: 0 } }; this.stage = stage; this.heap = 0;
    const layer = (order, front, depthTest, most = MAX) => {
      const herd = new Herd(most, [-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], [0, 1, 2, 0, 2, 3], FIELDS);
      const mesh = herd.wear(stage.add(new THREE.Mesh(herd.geometry, material({ uniforms, vertex: VERTEX, fragment: FRAGMENT, transparent: true, depthTest, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), { front })); mesh.renderOrder = order; return herd;
    };
    this.low = layer(ORDER.flats, false, false); this.high = layer(ORDER.fx, true, true); this.top = layer(ORDER.struck, true, true, STRUCK); this.over = false; // over：現在畫的是不是打在自己身上的
    this.live = []; this.now = []; this.paint = null; this.gain = 1; this.icy = false; this.mine = null; this.veil = 0; this.glare = 0; // mine：自己的胸口在哪裡（actors.js 每格更新）；glare：自己被亮光蓋住多少，0～1。gain：現在這個人的特效要多濃（隊友的比自己的淡）
  }
  async ready() { this.paint = await fetch('assets/fx/paint.json').then(r => r.json()); }
  // 一張小圖。size 開始與結束大小、color 開始與結束顏色、fade 前後淡入淡出佔多少
  add(o) { if (this.live.length < MAX) this.live.push({ t: 0, life: .5, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, rot: 0, spin: 0, size: [1, 1], wide: 1, color: [1, 1, 1], alpha: 1, glow: 1, mode: 0, look: 0, fadeIn: 0, fadeOut: .6, delay: 0, floor: false, wipe: 0, over: this.over, icy: this.icy, ...o, alpha: (o.alpha ?? 1) * this.gain }); }
  // 只畫這一格：燈光的暈、一直跟著東西走的圖
  once(o) { this.now.push(this.gain === 1 && !this.icy ? o : { ...o, icy: this.icy, alpha: (o.alpha ?? 1) * this.gain }); }
  rect(look) {
    if (isSheet(look)) return sheetRect(look);
    if (typeof look === 'string') { const [x, y, w, h] = this.paint.spots[look], [W, H] = this.paint.size; return [x / W, y / H, (x + w) / W, (y + h) / H, 2, w / h]; }
    if (look < 16) { const x = look % 4, y = look >> 2; return [x / 4, y / 4, (x + 1) / 4, (y + 1) / 4, 0, 1]; }
    const k = look - 20, x = k % 5, y = Math.floor(k / 5); return [x / 5, y / 4, (x + 1) / 5, (y + 1) / 4, 1, 1];
  }
  step(dt) {
    this.veil = this.heap = 0; for (const o of this.now) this.lay(o, o.size, o.alpha ?? 1, 0); this.now.length = 0; const keep = [];
    for (const p of this.live) {
      if (p.delay > 0) { p.delay -= dt; keep.push(p); continue; }
      p.t += dt; if (p.t >= p.life) continue; keep.push(p);
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      if (p.floor && p.y < .04) { p.y = .04; p.vy *= -.35; p.vx *= .6; p.vz *= .6; p.spin *= .5; }
      const k = p.t / p.life, e = 1 - (1 - k) * (1 - k);
      this.lay(p, p.size[0] + (p.size[1] - p.size[0]) * e, p.alpha * (p.fadeIn && k < p.fadeIn ? k / p.fadeIn : 1) * (k > 1 - p.fadeOut ? (1 - k) / p.fadeOut : 1), p.wipe ? Math.min(1, k * 1.25 + .02) : 0);
    }
    this.live = keep; this.low.flush(); this.high.flush(); this.top.flush(); const pile = this.uniforms.uPile; pile.value += (Math.min(1, Math.max(0, (sound(this.heap) - PILE.from) / (PILE.to - PILE.from))) - pile.value) * (1 - Math.exp(-dt * PILE.calm)); this.glare += (Math.min(1, sound(this.veil) * GLARE) - this.glare) * (1 - Math.exp(-dt * 16));
  }
  // 這張圖蓋住自己的胸口多少。把前後和高低都換成畫面上的高低來算
  blind(o, size, alpha, mode, aspect) {
    const { mine } = this; if (!mine || mode === MODE.fly || size < WIDE) return 0; const { rot = 0, wide = 1, color } = o;
    const dx = mine.x - o.x, dy = mine.v - (o.y * RISE - o.z * SLOPE + (mode === MODE.rise ? size * .42 : 0)), c = Math.cos(rot), s = Math.sin(rot), a = Math.abs(size * wide * aspect) / 2, b = size / 2 * (mode === MODE.flat ? SLOPE : 1), q = ((dx * c + dy * s) / a) ** 2 + ((dy * c - dx * s) / b) ** 2;
    return q >= 1 ? 0 : alpha * (1 - q) * Math.min(1, Math.max(...color));
  }
  // 這張圖在畫面上加了多少光
  light({ x, z, wide = 1, color, glow = 1 }, r, size, alpha) { const { x: fx, z: fz } = this.stage.focus; return Math.abs(x - fx) > PILE.x || Math.abs(z - fz) > PILE.z ? 0 : alpha * Math.min(PILE.most, size * size * Math.abs(wide * r[5])) * Math.max(...color) * (.25 + .75 * glow); }
  // 放進哪一批。貼地的遇到台階和池邊要沿著斜坡貼；loose：自己管高度（水上的蓮葉）
  lay(o, size, alpha, wipe) {
    const rect = this.rect(o.look), mode = o.mode ?? 0;
    if (mode !== MODE.flat) { this.put(o.over ? this.top : this.high, o, rect, size, alpha, wipe, mode, o.y, 0); return; }
    if (o.loose) { this.put(this.low, o, rect, size, alpha, wipe, mode, o.y, 0); return; }
    const up = o.y - surface(o.x, o.z); if (up > LOW) { this.put(this.high, o, rect, size, alpha, wipe, mode, o.y, up); return; }
    const { y, how } = layOn(o.x, o.z, size * Math.max(1, Math.abs((o.wide ?? 1) * rect[5])) * .71); this.put(this.low, o, rect, size, alpha, wipe, mode + how * 8, how ? 0 : y + Math.max(.01, up), 0);
  }
  put(herd, o, r, size, alpha, wipe, mode, y, up) {
    if (herd === this.high) this.veil += this.blind(o, size, alpha, mode, r[5]); if (herd !== this.low) this.heap += this.light(o, r, size, alpha);
    const i = herd.next(); if (i < 0) return; const { aAt, aSize, aTint, aRect, aMore } = herd.a, { icy, glow = 1 } = o, c = chill(o.color, icy);
    aAt.setXYZW(i, o.x, y, o.z, o.rot ?? 0); aSize.setXYZW(i, size * (o.wide ?? 1) * r[5], size, mode, icy && r[4] === 3 ? ICY : r[4]); aTint.setXYZW(i, c[0], c[1], c[2], alpha); aRect.setXYZW(i, r[0], r[1], r[2], r[3]);
    if (mode === MODE.fly) aMore.setXYZW(i, glow, o.vx, o.vy, o.vz); else aMore.setXYZW(i, glow, wipe, o.wipe ?? 0, up);
  }
}
