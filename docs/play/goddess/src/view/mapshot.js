// 小地圖的底圖：把真的地面從正上方拍一張，再點上樹冠和石頭。開場拍一次就好。
import * as THREE from '../../vendor/three.module.min.js';
import { HALF, LAMPS, ROCKS } from '../sim/map.js';
import { U } from './light.js';
import { applyMood, moodAt } from './mood.js';

const SIZE = 560, EDGE = HALF + 4, GROUND = 5, CROWN = { spring: ['#c9618f', '#f4a6c6'], summer: ['#1f5b2c', '#4f9b45'], autumn: ['#9a4417', '#e58a35'], winter: ['#5b7fa6', '#d8ecff'] };
const tone = v => { const x = Math.max(0, v) * 1.9, y = x * (1.9 * x + .06) / (x * (1.75 * x + .66) + .11); return 255 * Math.min(1, y) ** (1 / 2.2); };

export function mapShot(world) {
  const { stage, grove } = world, r = stage.r, cam = new THREE.OrthographicCamera(-EDGE, EDGE, EDGE, -EDGE, 1, 200), keep = stage.scene.children.map(o => o.visible);
  cam.position.set(0, 100, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  applyMood(moodAt(.1)); U.uFogRange.value.set(900, 1000); U.uShadowMatrix.value.makeScale(0, 0, 0);
  LAMPS.slice(0, U.uLamp.value.length).forEach((l, i) => { U.uLamp.value[i].set(l.at[0], 3, l.at[1], 13); U.uLampColor.value[i].set(1.1, .8, .5); });
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.FloatType, samples: 4 }), data = new Float32Array(SIZE * SIZE * 4);
  stage.scene.children.forEach((o, i) => { o.visible = i < GROUND; });
  r.setRenderTarget(target); r.setClearColor(0x10121b, 1); r.clear(true, true, false); r.render(stage.scene, cam); r.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, data); r.setRenderTarget(null); target.dispose();
  stage.scene.children.forEach((o, i) => { o.visible = keep[i]; });
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE; const g = canvas.getContext('2d'), image = g.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const from = ((SIZE - 1 - y) * SIZE + x) * 4, to = (y * SIZE + x) * 4; for (let c = 0; c < 3; c++) image.data[to + c] = tone(data[from + c]); image.data[to + 3] = 255; }
  g.putImageData(image, 0, 0); plants(g, grove.list); hush(g);
  return canvas;
}
// 底圖收暗、收淡一點，上面的紅點和頭像才跳得出來
function hush(g) { const image = g.getImageData(0, 0, SIZE, SIZE), d = image.data; for (let i = 0; i < d.length; i += 4) { const l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; for (let c = 0; c < 3; c++) d[i + c] = (l + (d[i + c] - l) * .74) * .82; } g.putImageData(image, 0, 0); }
function plants(g, trees) {
  const k = SIZE / (EDGE * 2), blob = (x, z, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc((x + EDGE) * k, (z + EDGE) * k, r * k, 0, Math.PI * 2); g.fill(); };
  for (const [x, z, r] of ROCKS) { blob(x + .4, z + .5, r, 'rgba(8,9,14,.4)'); blob(x, z, r * .9, '#565866'); blob(x - r * .2, z - r * .25, r * .5, '#72747f'); }
  // 樹冠大片連在一起：先鋪一層影子，再鋪深色、淺色
  const crowns = trees.map(t => ({ x: t.x, z: t.z, r: t.size * .47, tone: CROWN[t.sheet.slice(6)] }));
  for (const c of crowns) blob(c.x + .6, c.z + .9, c.r, 'rgba(8,9,14,.34)'); for (const c of crowns) blob(c.x, c.z, c.r, c.tone[0]); g.globalAlpha = .5; for (const c of crowns) blob(c.x - c.r * .2, c.z - c.r * .3, c.r * .55, c.tone[1]); g.globalAlpha = 1;
}
