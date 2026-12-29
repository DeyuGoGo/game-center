// 車流與行人號誌：綠燈時車子會停在斑馬線前。
import { makePerson, animatePerson, turnTo } from './figure.js';
import { makeCar, makeTruck, makeScooter, spin } from './vehicles.js';
import { CROSS_X, CROSS_HALF } from './street.js';
import { LIME, CORAL, CREAM, CYAN, PINK, AMBER, INK } from './textures.js';

const WALK = 8;
const DRIVE = 9;
const EDGE = 43;
const LANES = [{ z: 3.7, dir: -1 }, { z: 6.95, dir: 1 }];
const speedFor = () => 6 + Math.random() * 3;

const FLEET = [
  () => makeScooter('#e2432f', { top: { kind: 'jacket', color: '#3b5f8f', trim: CREAM }, hat: ['helmet', '#e2432f', CREAM] }, 3), () => makeCar(AMBER, { art: 'taxi', shape: 'sedan', taxi: true, number: 'TX 119' }),
  () => makeScooter('#2f8fa8', { sex: 'f', style: 'long', hair: '#5a3a2c', top: { kind: 'hoodie', color: CREAM, trim: CORAL }, bottom: { kind: 'shorts', color: '#3a3d49' }, hat: ['helmet', CYAN, INK] }, 1), () => makeTruck('#3f8f7f'),
  () => makeCar('#ece6da', { art: 'racer', number: 'GG 08' }), () => makeScooter('#ece6da', { top: { kind: 'tee', color: '#7a5a9c', trim: LIME }, hat: ['helmet', '#2b2d38', LIME] }, 2),
  () => makeCar('#5a78a8', { shape: 'sedan', number: 'HB 27' }), () => makeScooter(PINK, { sex: 'f', style: 'bob', top: { kind: 'jacket', color: '#4f7f64', trim: AMBER }, hat: ['helmet', AMBER, INK] }, 6), () => makeCar('#6a4b8c', { art: 'loud', shape: 'van', number: 'YA 77' }), () => makeCar('#c4553a', { number: 'KK 31' }),
];
const WALKERS = [
  { look: { sex: 'f', style: 'long', hair: '#7a4030', top: { kind: 'hoodie', color: CORAL, trim: CREAM }, bottom: { kind: 'pants', color: '#4a5270' }, extras: ['backpack'] }, z: 1.25, range: [-8.4, 8.4], dir: 1, speed: 1.35 },
  { look: { style: 'spiky', hair: '#22242c', height: 1.78, top: { kind: 'jacket', color: '#3f6f64', trim: LIME }, bottom: { kind: 'pants', color: '#2f323d', fat: 1.2 }, extras: ['shades'] }, z: 9.45, range: [-26, 26], dir: -1, speed: 1.55 },
  { look: { sex: 'f', style: 'bun', hair: '#4a3a55', top: { kind: 'tee', color: '#ece6da', stripe: PINK }, bottom: { kind: 'skirt', color: '#5a4a7a' }, hat: ['headphones', INK, CYAN] }, z: 9.85, range: [-26, 26], dir: 1, speed: 1.2 },
  { look: { style: 'short', hair: '#5a4436', top: { kind: 'shirt', color: AMBER }, bottom: { kind: 'shorts', color: '#4a4e59' }, hat: ['cap', '#2b2d38', LIME], extras: ['phone'] }, z: 0.95, range: [16, 34], dir: -1, speed: 1.1, pose: 'phone' },
];

export function buildTraffic(scene) {
  const cars = FLEET.map((make, i) => {
    const lane = LANES[i % 2]; const v = make();
    v.mesh.position.set(-34 + Math.floor(i / 2) * 16 + (i % 2) * 7, 0, lane.z);
    v.mesh.rotation.y = lane.dir > 0 ? 0 : Math.PI;
    scene.add(v.mesh);
    return { ...v, dir: lane.dir, cruise: speedFor(), speed: 6 };
  });
  const walkers = WALKERS.map((w, i) => {
    const p = makePerson(w.look);
    p.position.set(Math.max(w.range[0], Math.min(w.range[1], -6 + i * 9)), 0.115, w.z);
    p.rotation.y = (w.dir * Math.PI) / 2;
    scene.add(p);
    return { ...w, p };
  });
  let clock = 0;

  // 與前車、停止線的最近距離，決定要不要煞車。
  const room = (c, stop) => {
    const x = c.mesh.position.x;
    const ahead = cars.filter((o) => o !== c && o.dir === c.dir)
      .map((o) => (o.mesh.position.x - x) * c.dir - (o.len + c.len) / 2).filter((d) => d > -1);
    const line = (CROSS_X - c.dir * (CROSS_HALF + 0.75) - x) * c.dir - c.len / 2;
    return Math.min(...ahead, stop && line > -0.5 ? line : Infinity);
  };
  const drive = (c, dt, stop) => {
    const target = Math.min(c.cruise, Math.max(0, (room(c, stop) - 0.6) * 1.9));
    const accel = Math.max(-16 * dt, Math.min(5 * dt, target - c.speed));
    c.speed = Math.max(0, c.speed + accel);
    c.mesh.position.x += c.speed * c.dir * dt;
    c.mesh.rotation.z += ((accel / dt) * -0.0035 - c.mesh.rotation.z) * Math.min(1, dt * 6);
    spin(c, c.speed * dt);
    const entry = -EDGE * c.dir;
    const clear = cars.every((o) => o === c || o.dir !== c.dir || Math.abs(o.mesh.position.x - entry) > 7);
    if (c.mesh.position.x * c.dir > EDGE && clear) { c.mesh.position.x = entry; c.cruise = speedFor(); }
  };

  function update(dt, me) {
    clock = (clock + dt) % (WALK + DRIVE);
    const walk = clock < WALK;
    const stop = walk || clock > WALK + DRIVE - 1.4;
    cars.forEach((c) => drive(c, dt, stop));
    walkers.forEach((w) => {
      const x = w.p.position.x + w.dir * w.speed * dt;
      if (x < w.range[0] || x > w.range[1]) w.dir = -w.dir;
      else w.p.position.x = x;
      // 主角擋在前面時側身讓開。
      const ahead = (me.x - w.p.position.x) * w.dir; const near = ahead > -0.6 && ahead < 1.9 && Math.abs(me.z - w.z) < 0.75;
      w.p.position.z += ((near ? w.z + (me.z > w.z ? -0.62 : 0.62) : w.z) - w.p.position.z) * Math.min(1, dt * 3.2);
      turnTo(w.p, (w.dir * Math.PI) / 2, dt * 0.4);
      animatePerson(w.p, dt, w.speed, w.pose);
    });
    return { walk, left: Math.ceil(walk ? WALK - clock : WALK + DRIVE - clock) };
  }
  const hit = (pos) => cars.find((c) => c.speed > 1.5
    && Math.abs(c.mesh.position.x - pos.x) < c.len / 2 + 0.25 && Math.abs(c.mesh.position.z - pos.z) < (c.len < 2 ? 0.6 : 1.05));
  // 貼到鏡頭前的車和路人先不畫，免得整個畫面被塞滿。
  const clear = (eye) => {
    cars.forEach((c) => { c.mesh.visible = Math.abs(c.mesh.position.x - eye.x) > c.len / 2 + 0.9 || Math.abs(c.mesh.position.z - eye.z) > 1.7; });
    walkers.forEach(({ p }) => { p.visible = Math.hypot(p.position.x - eye.x, p.position.z - eye.z) > 1.7; });
  };
  return { update, hit, clear, cars };
}
