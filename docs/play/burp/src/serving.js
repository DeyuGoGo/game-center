// 各站手邊的東西：飲料機的拉桿、水柱與杯子，沾醬小杯、紙袋、手上的硬幣。
import * as THREE from 'three';
import { box, cyl, group, mat, bake, at } from './kit.js';
import { makeBag } from './food.js';
import { SAUCES } from './orders.js';
import { CREAM, CORAL, LIME } from './textures.js';

// 三個出水口離飲料機中心多遠。
export const TAPS = { melon: -0.72, tea: 0, milktea: 0.72 };
const BAR = [-7.1, -10.7];
const LIQUID = { melon: '#eda52a', tea: '#9c3d14', milktea: '#dba274' };
const CUP = { tall: 0.17, low: 0.043, high: 0.058, y: 1.062, z: -10.37 };
const NOZZLE = 1.452;
const wide = (t) => CUP.low + (CUP.high - CUP.low) * t;

// 透明杯：兩圈萊姆色的線就是要倒到的高度。
function openCup() {
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(CUP.high, CUP.low, CUP.tall, 28, 1, true).translate(0, CUP.tall / 2, 0), new THREE.MeshStandardMaterial({ color: '#f4fbfc', transparent: true, opacity: 0.16, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  const line = (t) => { const m = new THREE.Mesh(new THREE.TorusGeometry(wide(t) + 0.0012, 0.0016, 6, 36), new THREE.MeshBasicMaterial({ color: LIME })); m.rotation.x = Math.PI / 2; m.position.y = CUP.tall * t; return m; };
  const rim = new THREE.Mesh(new THREE.TorusGeometry(CUP.high, 0.0026, 8, 36), mat('#ffffff')); rim.rotation.x = Math.PI / 2; rim.position.y = CUP.tall;
  const drink = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28), new THREE.MeshStandardMaterial({ roughness: 0.25 }));
  const base = drink.geometry.attributes.position.array.slice(); const p = drink.geometry.attributes.position;
  // 液面升高時，杯子上寬下窄，所以每一圈的半徑要跟著算。
  const setLevel = (fill) => { for (let i = 0; i < p.count; i += 1) { const up = base[i * 3 + 1] + 0.5; const r = wide(up * fill) * 0.95; p.setXYZ(i, base[i * 3] * r, 0.004 + up * fill * CUP.tall, base[i * 3 + 2] * r); } p.needsUpdate = true; };
  return { root: group(shell, rim, drink, line(0.76), line(0.9)), drink, setLevel };
}
const dip = (color) => bake(group(cyl(0.032, 0.025, 0.03, [0, 0.015, 0], CREAM, 18), cyl(0.0285, 0.0285, 0.004, [0, 0.0295, 0], mat(color, { roughness: 0.2 }), 18)));

export function createServing(scene, player) {
  const cup = openCup();
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.006, 1, 10).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.2 }));
  const levers = Object.entries(TAPS).map(([id, x]) => { const g = at(bake(group(box([0.016, 0.13, 0.016], [0, -0.055, 0], '#b9bdc6', 0.004), box([0.052, 0.062, 0.022], [0, -0.13, 0.004], CORAL, 0.008))), BAR[0] + x, 1.7, BAR[1] + 0.4); return { id, g }; });
  // 沾醬拿一份就在她面前多一小杯，兩排各六個。
  const dips = SAUCES.map((s) => Array.from({ length: 4 }, () => dip(s.color)));
  const bag = at(makeBag(), 5.4, 1.066, -9.63); bag.scale.setScalar(0.88);
  const coin = cyl(0.0165, 0.0165, 0.004, [0.004, -0.106, 0.03], mat('#f2c02e', { roughness: 0.2 }), 20); coin.rotation.set(0, 0, Math.PI / 2);
  scene.add(cup.root, stream, bag, ...levers.map((l) => l.g), ...dips.flat());

  const showDips = (on, sauces) => {
    let n = 0;
    dips.forEach((row, i) => row.forEach((m, k) => {
      m.visible = on && (sauces[SAUCES[i].id] ?? 0) > k;
      if (!m.visible) return;
      m.position.set(7.83 + (n % 2) * 0.075, 0.977, -4.76 - Math.floor(n / 2) * 0.08); n += 1;
    }));
  };
  // drink 是正在倒的那一種；pour 是倒了多少、有沒有按著。
  function update({ panel, drink, pour, sauces }, time, dt) {
    const pouring = panel === 'pour' && Boolean(drink);
    cup.root.visible = pouring; stream.visible = pouring && pour.holding;
    if (pouring) {
      const x = BAR[0] + TAPS[drink]; const level = CUP.y + 0.004 + pour.fill * CUP.tall;
      cup.root.position.set(x, CUP.y, CUP.z); cup.setLevel(Math.max(0.01, Math.min(1, pour.fill)));
      cup.drink.material.color.set(LIQUID[drink]); stream.material.color.set(LIQUID[drink]);
      stream.position.set(x + Math.sin(time * 37) * 0.0012, NOZZLE, CUP.z); stream.scale.set(1, NOZZLE - level, 1);
    }
    levers.forEach(({ id, g }) => { const goal = pouring && pour.holding && id === drink ? 0.34 : 0; g.rotation.x += (goal - g.rotation.x) * (1 - Math.exp(-dt * 18)); });
    showDips(panel === 'sauce', sauces ?? {});
    bag.visible = panel === 'bag'; coin.visible = panel === 'pay';
    if (coin.visible) player.userData.bones.handR.add(coin);
  }
  return { update };
}
