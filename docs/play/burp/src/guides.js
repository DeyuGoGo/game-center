// 指路：地上的目標圈、螢幕邊緣的方向標、來車警示。
import * as THREE from 'three';
import { canvasTexture } from './kit.js';
import { project } from './camera.js';
import { ground } from './walk.js';
import * as ui from './ui.js';
import { layout } from './layout.js';

// 方向標離畫面邊緣多遠：左右、上、下，以及右邊多寬的範圍要讓開訂單。
const EDGES = { wide: [84, 204, 170, 330], tall: [48, 150, 240, Infinity], short: [64, 132, 96, 270] };

export function createGuides(scene, camera) {
  const { texture } = canvasTexture(256, 256, (c) => {
    c.translate(128, 128); c.strokeStyle = '#d9ff3f'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 116, 0, 7); c.stroke(); c.lineWidth = 20;
    for (let i = 0; i < 4; i += 1) { c.beginPath(); c.arc(0, 0, 92, i * Math.PI / 2 + 0.2, i * Math.PI / 2 + 1.15); c.stroke(); }
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, color: '#ffffff' }));
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);

  const point = (spot, time, hide) => {
    ring.position.set(spot.x, ground(spot.z) + 0.035, spot.z); ring.rotation.z = time * 0.9; ring.scale.setScalar(1 + Math.sin(time * 5) * 0.05);
    const at = project(camera, spot.x, spot.top ?? 2.3, spot.z);
    const form = layout(); const [mx, head, foot, wing] = EDGES[form];
    const x = Math.max(mx, Math.min(innerWidth - mx, at.x)); const top = x > innerWidth - wing ? Math.max(head, ui.slipFoot() + 52) : head; const y = Math.max(top, Math.min(innerHeight - foot, at.y));
    const off = x !== at.x || y !== at.y;
    ui.marker(x, y, hide || (form !== 'wide' && ui.saying()) ? null : spot.label, off ? Math.atan2(at.y - y, at.x - x) : null);
  };
  // 站在路上或路邊時，把正在靠近的車標在螢幕左右側。
  const warn = (player, cars) => {
    const { x, z } = player.position; const e = camera.matrixWorld.elements; const danger = { left: 0, right: 0 };
    if (z < 1 || z > 9.6) return danger;
    cars.forEach((c) => {
      const gap = (x - c.mesh.position.x) * c.dir; const lane = Math.abs(c.mesh.position.z - z);
      if (gap < 0.5 || gap > 15 || c.speed < 1.5 || lane > 2.6) return;
      const side = (c.mesh.position.x - x) * e[0] > 0 ? 'right' : 'left';
      danger[side] = Math.max(danger[side], 1 - gap / 15);
    });
    return danger;
  };
  return { ring, point, warn };
}
