// 鏡頭：貼在主角背後的低角度跟拍；開面板切特寫；標題與結算是固定構圖。
import * as THREE from 'three';
import { layout } from './layout.js';

const OUT = { dist: 4.7, high: 0.46, fov: 42 };
const IN = { dist: 3.5, high: 0.42, fov: 47 };
const HEAD = 1.28;
const BIAS = 0.34; // 最多往目的地偏多少（弧度）
const ease = (t) => t * t * (3 - 2 * t);
const near = (dt, speed) => 1 - Math.exp(-dt * speed);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;

// 各站的特寫：從她右手邊沿著機台拍，人在左、手上的東西在中間、面板在右。
const SHOTS = {
  kiosk: { eye: [-4.86, 1.46, -4.4], at: [-6.46, 1.27, -4.62], fov: 42 }, pay: { eye: [-4.62, 1.42, -4.3], at: [-6.06, 1.24, -4.64], fov: 40 },
  pour: { eye: [-5.5, 1.46, -9.72], at: [-7.1, 1.31, -10.12], fov: 42 }, sauce: { eye: [7.46, 1.5, -3.36], at: [7.62, 1.16, -4.94], fov: 42 }, bag: { eye: [6.98, 1.54, -9.16], at: [5.4, 1.25, -9.42], fov: 42 },
  title: { eye: [0.7, 0.55, 15.35], at: [1.15, 1.66, 10.05], fov: 40, sway: 0.12 }, result: { eye: [2.8, 1.35, 20.2], at: [2.8, 0.98, 14], fov: 40, sway: 0.14 },
};
// 面板蓋住右邊多少，畫面重心就往左讓一半；橫拿手機時左邊還有訂單。直式畫面改成往上讓（TALL.up）。
const [panel, slip] = ['panel', 'slip'].map((id) => document.getElementById(id));
const slide = (shot) => {
  if (shot === 'title') return 0;
  const left = shot !== 'result' && layout() === 'short' && slip.open ? slip.offsetLeft + slip.offsetWidth : 0;
  return (innerWidth - panel.offsetLeft - left) / innerWidth / 2;
};
// 直式畫面：up 是往上讓多少、lift 把視線抬到臉、zoom 放寬視角。
const TALL = {
  title: { eye: [-0.6, 0.72, 14.3], at: [-1.0, 1.12, 11.2], up: 0.25, zoom: 1.05 }, result: { eye: [2.2, 1.35, 20.2], at: [2.2, 0.98, 14], up: 0.27, zoom: 1.25 },
  kiosk: { up: 0.27, lift: 0.06, zoom: 1.35 }, pay: { up: 0.21, lift: 0.04, zoom: 1.4 }, other: { up: 0.21, lift: 0.04, zoom: 1.35 },
};
// 橫拿手機時中間只剩一小條，視角放寬才裝得下人和她的手。
const framed = (name, form) => (form === 'tall' ? { ...SHOTS[name], lift: 0, ...(TALL[name] ?? TALL.other) } : { ...SHOTS[name], lift: 0, zoom: form === 'short' && !['title', 'result'].includes(name) ? 1.18 : 1 });

// 會擋住鏡頭的高櫃子：[x0, x1, z0, z1, 高度]。
const CABINETS = [[-7.02, -5.8, -5.14, -4.86, 2.24], [-4.72, -3.5, -5.14, -4.86, 2.24], [-8.45, -5.75, -11.2, -10.2, 2.4], [7.9, 8.7, -9.0, -8.2, 1.95]];
// 從人往鏡頭看，走到哪個比例會碰到櫃子；沒碰到是 1。
const reach = (from, to) => CABINETS.reduce((best, [x0, x1, z0, z1, h]) => {
  if (Math.min(from.y, to.y) > h) return best;
  const spans = [[from.x, to.x - from.x, x0, x1], [from.z, to.z - from.z, z0, z1]].map(([p, d, lo, hi]) => { const [m, n] = [(lo - p) / (d || 1e-6), (hi - p) / (d || 1e-6)]; return [Math.min(m, n), Math.max(m, n)]; });
  const enter = Math.max(spans[0][0], spans[1][0]); const leave = Math.min(spans[0][1], spans[1][1]);
  return enter < leave && enter > 0 && enter < best ? enter : best;
}, 1);

export function createCamera(camera, gfx) {
  const s = { yaw: 0, spin: 0, facing: 0, want: 0, bias: 0, lead: 0, orbit: 0, tilt: 0, idle: 9, inside: 0, porch: 0, arm: 1, blend: 0, lens: 42, slide: 0, up: 0, sway: 0, shake: 0, time: 0, dragging: false };
  const [a, b, eye, look, focus, shotEye, shotAt] = Array.from({ length: 7 }, () => new THREE.Vector3());
  focus.set(0, HEAD, 12);
  const face = (angle) => { s.facing = angle; };
  // 轉身時鏡頭從比較空的那一側繞過去；平常往下一個目的地偏一點，街景才有縱深。
  const aim = (home, p, [tx, tz]) => {
    const goal = home ? (p.x > 0 ? -Math.PI : Math.PI) : 0;
    if (Math.abs(Math.cos(goal) - Math.cos(s.facing)) > 0.1) s.facing = goal;
    const [dx, dz] = [tx - p.x, tz - p.z]; const turn = Math.atan2(-dx, -dz) - s.facing;
    s.want = clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -BIAS, BIAS) * ease(clamp((Math.hypot(dx, dz) - 1) / 3, 0, 1));
  };

  function follow(dt, p, vel) {
    const speed = Math.hypot(vel.x, vel.z);
    s.bias += (s.want - s.bias) * near(dt, 1.4);
    const theta = s.yaw + s.orbit + s.bias;
    const sideways = speed > 0.6 ? (vel.x * Math.cos(theta) - vel.z * Math.sin(theta)) / speed : 0;
    s.inside += ((p.z < -0.3 && Math.abs(p.x) < 9.2 ? 1 : 0) - s.inside) * near(dt, 3.2);
    // 掉頭時先慢後快再慢，不會一下甩過去。
    s.spin += ((s.facing - s.yaw) * 21 - s.spin * 8.6) * dt; s.yaw += s.spin * dt;
    s.lead += (sideways * 0.3 - s.lead) * near(dt, 1.7);
    s.idle += dt;
    if (!s.dragging && s.idle > 1.1 && speed > 0.6) { s.orbit *= Math.exp(-dt * 1.8); s.tilt *= Math.exp(-dt * 1.8); }
    a.set(p.x + vel.x * 0.1, p.y + HEAD, p.z + vel.z * 0.1);
    focus.x += (a.x - focus.x) * near(dt, 11); focus.z += (a.z - focus.z) * near(dt, 11); focus.y += (a.y - focus.y) * near(dt, 7);
    const wide = camera.aspect < 0.8 ? 1.22 : 1;
    const turn = theta - s.lead;
    // 站在店門前回頭時，鏡頭會退進店裡：拉近並抬高，矮牆才不會擋住腳。
    const porch = p.z > -0.3 && Math.abs(p.x) < 9.2 ? clamp((2.8 - p.z) / 1.3, 0, 1) * clamp(-Math.cos(turn) * 1.6, 0, 1) : 0;
    s.porch += (porch - s.porch) * near(dt, 3.5);
    const dist = mix(mix(OUT.dist, IN.dist, s.inside) * wide, 3.3, s.porch);
    eye.set(focus.x + Math.sin(turn) * dist * Math.cos(s.tilt), focus.y + mix(OUT.high, IN.high, s.inside) + s.porch * 0.5 + Math.sin(s.tilt) * dist, focus.z + Math.cos(turn) * dist * Math.cos(s.tilt));
    keepClear(p);
    pullIn(dt);
    look.set(focus.x, focus.y + 0.16, focus.z);
    return mix(OUT.fov, IN.fov, s.inside) + (camera.aspect < 0.8 ? 7 : 0);
  }
  // 不穿牆：被牆擋住時改成拉高往下看，人物才不會塞滿畫面。
  function keepClear(p) {
    b.copy(eye);
    const side = Math.abs(p.x);
    if (p.z < -0.3) {
      eye.x = clamp(eye.x, -8.3, 8.3); eye.z = Math.max(eye.z, -13.2); eye.y = Math.min(eye.y, 2.75);
      // 剛進門時鏡頭還在外面，要從門口看進來；離門越遠越放鬆。
      const door = clamp((-0.3 - p.z) / 0.8, 0, 1) * clamp((3.3 - side) / 0.9, 0, 1) * clamp((eye.z + 0.6) / 0.7, 0, 1);
      eye.x = mix(eye.x, clamp(eye.x, -0.75, 0.75), door);
    } else eye.z = mix(eye.z, Math.max(eye.z, 0.5), clamp((side - 8.6) / 1.2, 0, 1));
    eye.z = Math.min(eye.z, 22.1); eye.y = Math.max(eye.y, 0.35);
    const lost = Math.abs(b.z - eye.z) + (p.z < -0.3 && Math.abs(b.x) < 8.3 ? 0 : Math.abs(b.x - eye.x));
    if (lost > 0.05) eye.y = Math.min(eye.y + lost * 0.4, p.z < -0.3 ? 2.75 : 4.5);
  }
  // 櫃子擋在中間就停在它前面；會貼到人的話不拉，交給看穿遮擋物的網點。
  function pullIn(dt) {
    const long = Math.hypot(eye.x - focus.x, eye.z - focus.z); const room = reach(focus, eye) * long - 0.3;
    const want = room < long - 0.31 && room > 1.5 ? room / long : 1;
    s.arm += (want - s.arm) * near(dt, want < s.arm ? 12 : 3);
    eye.x = mix(focus.x, eye.x, s.arm); eye.z = mix(focus.z, eye.z, s.arm);
  }
  // 特寫擺在哪；換面板或換出水口時滑過去，不硬切。nudge 是同一站裡左右移幾公尺（飲料機有三個出水口）。
  function frame(name, nudge, t) {
    const { eye: from, at, fov, lift, zoom, up = 0, sway = 0.03 } = framed(name, layout());
    shotEye.lerp(a.set(from[0] + nudge, from[1], from[2]), t); shotAt.lerp(a.set(at[0] + nudge, at[1] + lift, at[2]), t);
    s.lens = mix(s.lens, fov * zoom, t); s.slide = mix(s.slide, up ? 0 : slide(name), t); s.up = mix(s.up, up, t); s.sway = sway;
  }
  // 往特寫靠過去；回傳視角與畫面重心要讓多少。
  function closeUp(fov) {
    const k = ease(s.blend);
    a.set(shotEye.x + Math.sin(s.time * 0.35) * s.sway, shotEye.y + Math.sin(s.time * 0.27) * s.sway * 0.3, shotEye.z);
    eye.lerp(a, k); look.lerp(shotAt, k);
    return [mix(fov, s.lens, k), s.slide * k, s.up * k];
  }

  function update(dt, p, vel, shot, nudge = 0) {
    s.time += dt;
    const fixed = shot === 'title' || shot === 'result';
    if (shot) frame(shot, nudge, fixed || s.blend === 0 ? 1 : near(dt, 7));
    s.blend = fixed ? 1 : clamp(s.blend + (shot ? dt : -dt) * 2.6, 0, 1);
    const wide = follow(dt, p, vel);
    const [fov, x, y] = s.blend > 0 ? closeUp(wide) : [wide, 0, 0];
    s.shake = Math.max(0, s.shake - dt * 1.9);
    camera.position.copy(eye); camera.position.x += Math.sin(s.time * 71) * s.shake * 0.14; camera.position.y += Math.sin(s.time * 57 + 1) * s.shake * 0.12;
    camera.fov = fov;
    gfx.shift(x, y);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  }
  const snap = (p) => { Object.assign(s, { yaw: s.facing, spin: 0, bias: 0, lead: 0, orbit: 0, tilt: 0, blend: 0, shake: 0, porch: 0, arm: 1, inside: p.z < -0.3 ? 1 : 0 }); focus.set(p.x, p.y + HEAD, p.z); };

  // 拖曳畫面可以環顧四周，放手走一段路會自己轉回來。
  const drag = (canvas, free) => {
    let last = null;
    canvas.addEventListener('pointerdown', (e) => { if (!free()) return; canvas.setPointerCapture(e.pointerId); last = [e.clientX, e.clientY]; s.dragging = true; });
    canvas.addEventListener('pointermove', (e) => { if (!last) return; s.orbit -= (e.clientX - last[0]) * 0.0052; s.tilt = clamp(s.tilt + (e.clientY - last[1]) * 0.003, -0.12, 0.85); last = [e.clientX, e.clientY]; s.idle = 0; });
    ['pointerup', 'pointercancel'].forEach((k) => canvas.addEventListener(k, () => { last = null; s.dragging = false; }));
  };
  return { update, snap, face, aim, drag, kick: (v) => { s.shake = v; }, focus, state: s };
}

// 世界座標投到螢幕；在鏡頭後面的點推到畫面邊緣。
const v = new THREE.Vector3();
export function project(camera, x, y, z) {
  v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  const behind = v.z > -0.2; const side = v.x;
  v.applyMatrix4(camera.projectionMatrix);
  return behind ? { x: side > 0 ? innerWidth * 2 : -innerWidth, y: innerHeight * 0.55, behind } : { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, behind };
}
