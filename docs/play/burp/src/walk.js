// 主角走路：依鏡頭方向轉換輸入、碰撞、站到機台前的定位、被車撞飛。
import { animateHero } from './hero.js';
import { turnTo } from './figure.js';
import { moveVector } from './input.js';

const SPEED = 5.2;
const RADIUS = 0.3;
const FLIGHT = 0.36; // 被撞之後在空中的秒數
export const STUN = 1.4; // 從被撞到爬起來的總秒數
// 每個面板對應的站位（x、z、面向）。
const SPOT = { kiosk: [-6.5, -4.39, Math.PI], pay: [-6.1, -4.39, Math.PI], pour: [-7.1, -9.92, Math.PI], sauce: [7.38, -5, Math.PI / 2], bag: [5.4, -9.13, Math.PI] };
export const ground = (z) => ((z > -0.2 && z < 1.88) || (z > 8.74 && z < 10.6) ? 0.115 : z <= -0.2 ? 0.03 : 0);

export function createWalk({ player, obstacles, onStep, onLand }) {
  let velocity = { x: 0, z: 0 }; let stride = 0; let basis = null; let airborne = false;
  const blocked = (x, z) => x < -20 || x > 20 || z > 18 || obstacles.some(([x0, x1, z0, z1]) => x > x0 - RADIUS && x < x1 + RADIUS && z > z0 - RADIUS && z < z1 + RADIUS);

  // 按住方向時沿用按下那一刻的方向，鏡頭轉過去也不會突然走歪。
  const heading = (view) => {
    const v = moveVector(); const going = v.x !== 0 || v.z !== 0;
    basis = going ? basis ?? view.facing : null;
    if (!going) return v;
    const t = basis + view.orbit; const [c, s] = [Math.cos(t), Math.sin(t)];
    return { x: v.x * c + v.z * s, z: -v.x * s + v.z * c };
  };
  const slide = (p, dt) => {
    const nx = p.x + velocity.x * dt; if (!blocked(nx, p.z)) p.x = nx;
    const nz = p.z + velocity.z * dt; if (!blocked(p.x, nz)) p.z = nz;
  };
  const settle = (p, dt, [x, z, turn]) => { const k = 1 - Math.exp(-dt * 9); p.x += (x - p.x) * k; p.z += (z - p.z) * k; turnTo(player, turn, dt); };

  const stop = () => { velocity = { x: 0, z: 0 }; basis = null; };
  // 落點被機車或路牌佔住就往兩旁找空位，不然會卡在裡面走不出來。
  const clearX = (x, z, dir) => Array.from({ length: 48 }, (_, i) => x + (i % 2 ? -dir : dir) * Math.ceil(i / 2) * 0.25).find((v) => !blocked(v, z)) ?? x;
  // 順著車子的方向，飛到最近的人行道上。
  function toss(dir) {
    const { x, z } = player.position; const north = z < 5.3; const edge = north ? 1.3 : 9.7;
    stop(); airborne = true;
    return { from: [x, z], to: [clearX(x + dir * 0.9, edge, dir), edge], turn: north ? 0 : Math.PI, side: north ? dir : -dir, dir };
  }
  function tumble(dt, stun, { from, to, turn, side, dir }) {
    const p = player.position; const air = STUN - stun; const t = Math.min(1, air / FLIGHT); const k = t * (2 - t); const bounce = Math.min(1, Math.max(0, air - FLIGHT) / 0.2);
    const z = from[1] + (to[1] - from[1]) * k;
    p.set(from[0] + (to[0] - from[0]) * k, ground(z) + Math.sin(Math.PI * t) * 0.62 + Math.sin(Math.PI * bounce) * 0.09, z);
    if (airborne && t === 1) { airborne = false; onLand(p, dir); }
    turnTo(player, turn, dt);
    animateHero(player, dt, 0, 'fall');
    player.rotation.z = -side * 1.38 * Math.min(1, stun * 2.4, t * 1.4);
  }

  function update(dt, { panel, nudge, stun, fall, pose, view }) {
    if (stun > 0) { tumble(dt, stun, fall); return; }
    const p = player.position; const from = { x: p.x, z: p.z };
    const v = panel ? { x: 0, z: 0 } : heading(view);
    const go = v.x !== 0 || v.z !== 0; const k = Math.min(1, dt * (go ? 11 : 15));
    velocity = { x: velocity.x + (v.x * SPEED - velocity.x) * k, z: velocity.z + (v.z * SPEED - velocity.z) * k };
    slide(p, dt);
    if (SPOT[panel]) { const [x, z, turn] = SPOT[panel]; settle(p, dt, [x + nudge, z, turn]); }
    if (go) turnTo(player, Math.atan2(v.x, v.z), dt);
    p.y += (ground(p.z) - p.y) * Math.min(1, dt * 18);
    const speed = Math.hypot(p.x - from.x, p.z - from.z) / dt;
    stride += speed * dt;
    if (stride > 1.2) { stride = 0; onStep(p); }
    animateHero(player, dt, speed, pose);
    player.rotation.z = 0;
  }
  return { update, blocked, toss, stop, get velocity() { return velocity; } };
}
