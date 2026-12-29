// 小特效：腳步灰塵、熱氣、撞到冒星星、交餐彩紙。
import * as THREE from 'three';
import { canvasTexture } from './kit.js';

// 漫畫式的煙：幾顆圓疊成一團，底部一塊淡影，邊緣乾脆。
const puff = () => canvasTexture(128, 128, (c) => {
  const cloud = (color, dx, dy, k) => { c.fillStyle = color; [[64, 70, 34], [38, 76, 22], [92, 78, 20], [52, 44, 22], [82, 48, 20]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x + dx, y + dy, r * k, 0, 7); c.fill(); }); };
  cloud('#c9c6d8', 0, 0, 1); cloud('#ffffff', -4, -6, 0.88);
}).texture;
const starTex = () => canvasTexture(64, 64, (c) => { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 13 : 29; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.fill(); }).texture;
const paper = () => canvasTexture(16, 16, (c) => { c.fillStyle = '#fff'; c.fillRect(2, 4, 12, 8); }).texture;

export function createFx(scene) {
  const maps = { puff: puff(), star: starTex(), paper: paper() };
  const pool = Array.from({ length: 90 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: maps.puff, transparent: true, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    return { s, life: 0 };
  });
  const emit = ({ kind = 'puff', at, vel, life, size, color, alpha = 0.6, grow = 0, gravity = 0, spin = 0 }) => {
    const p = pool.find((q) => q.life <= 0);
    if (!p) return;
    p.s.material.map = maps[kind];
    p.s.material.color.set(color);
    p.s.position.set(...at);
    p.s.visible = true;
    Object.assign(p, { vel: [...vel], life, span: life, size, alpha, grow, gravity, spin });
  };
  let dust = '#efe9e2';
  const update = (dt) => pool.forEach((p) => {
    if (p.life <= 0) return;
    p.life -= dt;
    if (p.life <= 0) { p.s.visible = false; return; }
    const t = 1 - p.life / p.span;
    p.vel[1] -= p.gravity * dt;
    p.s.position.x += p.vel[0] * dt; p.s.position.y = Math.max(0.05, p.s.position.y + p.vel[1] * dt); p.s.position.z += p.vel[2] * dt;
    p.s.scale.setScalar(p.size * (1 + p.grow * t) * Math.min(1, (1 - t) * 2.6) * Math.min(1, t * 9 + 0.3));
    p.s.material.opacity = p.alpha * Math.min(1, t * 7) * Math.min(1, (1 - t) * 1.8);
    p.s.material.rotation += p.spin * dt;
  });
  const r = (n) => (Math.random() - 0.5) * n;
  return {
    update,
    // 灰塵跟著時段染色，晚上才不會一團一團白的。
    tint: (color) => { dust = color; },
    dust: ({ x, z }) => emit({ at: [x + r(0.15), 0.16, z + r(0.15)], vel: [r(0.3), 0.4, r(0.3)], life: 0.36, size: 0.12, grow: 1.5, color: dust, alpha: 0.7, spin: r(3) }),
    steam: ({ x, y, z }) => emit({ at: [x + r(0.2), y, z + r(0.15)], vel: [r(0.14), 0.62, r(0.1)], life: 0.9, size: 0.075, grow: 1.1, color: '#ffffff', alpha: 0.85, spin: r(2) }),
    // 被撞：星星從撞擊點往四面八方炸開；落地：揚起一圈灰塵，頭上冒幾顆小星星。
    burst: ({ x, z }) => { for (let i = 0; i < 14; i += 1) { const a = (i / 14) * 6.28 + r(0.3); const v = 2.6 + Math.random() * 3; emit({ kind: 'star', at: [x + Math.cos(a) * 0.2, 1 + Math.sin(a) * 0.2, z + r(0.4)], vel: [Math.cos(a) * v, 1.4 + Math.sin(a) * v, r(2)], life: 0.5 + Math.random() * 0.35, size: 0.18 + Math.random() * 0.3, color: ['#d9ff3f', '#ff6a3d', '#ffffff'][i % 3], alpha: 1, gravity: 5, spin: r(16) }); } },
    land: ({ x, z }, dir) => {
      for (let i = 0; i < 10; i += 1) { const a = (i / 10) * 6.28; emit({ at: [x + dir * 0.7 + Math.cos(a) * 0.5, 0.2, z + Math.sin(a) * 0.25], vel: [Math.cos(a) * 1.7, 0.5, Math.sin(a) * 0.9], life: 0.5, size: 0.24, grow: 1.3, color: dust, alpha: 0.75, spin: r(3) }); }
      for (let i = 0; i < 5; i += 1) emit({ kind: 'star', at: [x + dir * 1.4 + r(0.5), 0.5, z + r(0.2)], vel: [(i - 2) * 0.45, 1.9 + Math.random() * 0.5, r(0.4)], life: 0.95, size: 0.17, color: '#d9ff3f', alpha: 1, gravity: 3.2, spin: r(10) });
    },
    confetti: ({ x, y, z }) => { for (let i = 0; i < 60; i += 1) emit({ kind: 'paper', at: [x + r(3), y + Math.random(), z + r(1)], vel: [r(2.6), 2.4 + Math.random() * 2, r(1.6)], life: 2.2 + Math.random(), size: 0.13, color: ['#ff6a3d', '#d9ff3f', '#ffc22e', '#ff5a92', '#3fd3ea'][i % 5], alpha: 1, gravity: 3.4, spin: r(14) }); },
  };
}
