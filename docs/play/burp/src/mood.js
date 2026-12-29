// 光線與時段：太陽、補光、天空、調色，還有晚上才亮的街燈與招牌。
import * as THREE from 'three';
import { light } from './toon.js';
import { setGlow } from './props.js';
import { setHeadlights } from './vehicles.js';

const MOODS = {
  noon: { top: '#1f78d6', mid: '#63b5ee', low: '#d3ecf5', cloud: '#ffffff', dim: '#b4c8e8', stars: 0, sun: '#fff0d0', power: 3.3, at: [-14, 19, 13], hemi: ['#c4d8ff', '#a08a86', 0.95], env: 0.3, floor: '#8d8790', exposure: 0.98, fill: ['#dfe8ff', 0.4], fog: ['#c3def0', 16, 112], dust: '#f2ece4', glow: 0.06, lamp: 0, shop: 7, bloom: 0.26, rim: ['#ffffff', '#cfe6ff', 0.32], shade: '#e2dcff', lift: '#0b0818', saturation: 1.12 },
  dusk: { top: '#40479c', mid: '#e0717c', low: '#ffc27c', cloud: '#ffb08a', dim: '#a2608e', stars: 0.2, sun: '#ffa35c', power: 3.6, at: [-24, 9.4, 12], hemi: ['#b9a4f0', '#93695f', 0.8], env: 0.34, floor: '#7a5e66', exposure: 1.0, fill: ['#ffd0b8', 0.55], fog: ['#eb9f86', 14, 108], dust: '#f0b9a2', glow: 0.55, lamp: 5.5, shop: 9, bloom: 0.36, rim: ['#ffb45e', '#a48cff', 0.9], shade: '#e6ccff', lift: '#160a22', saturation: 1.0 },
  night: { top: '#070c28', mid: '#1a2158', low: '#573a86', cloud: '#454486', dim: '#262556', stars: 1, sun: '#86a8ff', power: 1.05, at: [13, 20, 13], hemi: ['#6f7fd8', '#4d3d68', 0.95], env: 0.42, floor: '#2a2c48', exposure: 1.12, fill: ['#c9cfff', 0.75], fog: ['#3a3270', 14, 100], dust: '#8d90cc', glow: 1, lamp: 20, shop: 10, bloom: 0.44, rim: ['#58e4ff', '#ff62b4', 1.05], shade: '#cfd2ff', lift: '#0d0a26', saturation: 1.18 },
};

export function buildMood(scene, gfx, sky) {
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  const sun = new THREE.DirectionalLight('#fff', 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, near: 1, far: 80 });
  sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0002; sun.shadow.radius = 1.4;
  const fill = new THREE.DirectionalLight('#fff', 0);
  scene.add(hemi, sun, sun.target, fill, fill.target);
  const lamp = (color, x, y, z, reach, share) => { const l = new THREE.PointLight(color, 0, reach, 1.5); l.position.set(x, y, z); l.userData.share = share; scene.add(l); return l; };
  const lamps = [lamp('#ffc070', -10.9, 4.3, 12, 15, 1), lamp('#ffc070', 11.6, 4.3, 12, 15, 1), lamp('#ffb860', 4, 2.9, 14.2, 11, 0.6), lamp('#ff7a4a', 0, 2.2, 3.6, 14, 0.9), lamp('#46d8f0', 13.6, 3.2, 1.6, 12, 0.6)];

  // 陰影範圍跟著人走；位置對齊陰影圖的格子，走路時邊緣才不會閃。
  const [dir, right, up, spot] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const aimSun = (x, z) => {
    const snap = (axis, size) => { const d = spot.dot(axis); spot.addScaledVector(axis, Math.round(d / size) * size - d); };
    spot.set(x, 0, z);
    right.set(0, 1, 0).cross(dir).normalize(); up.copy(dir).normalize().cross(right);
    snap(right, 52 / 4096); snap(up, 40 / 4096);
    sun.target.position.copy(spot); sun.position.copy(spot).add(dir);
  };
  let base = MOODS.noon;
  // 補光永遠從鏡頭右上方來，人物正面才看得清楚；室內沒有太陽，補光要接手當主光。
  const aimFill = (yaw, inside) => {
    fill.position.set(Math.sin(yaw + 0.7) * 10, 7, Math.cos(yaw + 0.7) * 10).add(fill.target.position);
    fill.intensity = base.fill[1] + (Math.max(1.15, base.fill[1]) - base.fill[1]) * inside;
  };
  const setMood = (name) => {
    const m = MOODS[name]; base = m;
    ['top', 'mid', 'low', 'cloud', 'dim'].forEach((k) => sky.uniforms[k].value.set(m[k]));
    sky.uniforms.stars.value = m.stars;
    scene.fog = new THREE.Fog(m.fog[0], m.fog[1], m.fog[2]);
    dir.set(...m.at); light.sun.value.copy(dir).normalize(); sky.uniforms.sun.value.copy(light.sun.value);
    sun.color.set(m.sun); sun.intensity = m.power; aimSun(0, 3);
    hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2];
    fill.color.set(m.fill[0]);
    light.rimA.value.set(m.rim[0]); light.rimB.value.set(m.rim[1]); light.rim.value = m.rim[2];
    const { look } = gfx.post;
    look.exposure.value = m.exposure; look.bloom.value = m.bloom; look.saturation.value = m.saturation; look.shade.value.set(m.shade); look.lift.value.set(m.lift);
    gfx.setEnvironment(sky, m.floor, m.env);
    lamps.forEach((l) => { l.intensity = m.lamp * l.userData.share; });
    setGlow(m.glow); setHeadlights(m.glow);
    return m;
  };
  return { setMood, aimSun, aimFill };
}
