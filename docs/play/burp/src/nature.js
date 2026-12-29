// 樹、樹籬、草、花與鴿子。葉子用大塊葉簇，明暗跟著整團樹冠走，遠看就是一筆一筆的色塊。
import * as THREE from 'three';
import { ball, lathe, group, mat, mesh, seeded, at } from './kit.js';
import { noInk } from './toon.js';

const wind = { value: 0 };
export const setWind = (t) => { wind.value = t; };
// blob：法線改用「從樹冠中心往外」的方向，整團葉子才會只有亮、暗兩面。
const windy = (material, code, blob = false) => {
  material.onBeforeCompile = (s) => {
    s.uniforms.uTime = wind;
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;');
    s.vertexShader = `uniform float uTime;\n${blob ? 'attribute vec3 outward;\n' : ''}${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${code}`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>\n${blob ? 'transformedNormal = normalMatrix * outward;' : ''}`);
  };
  material.customProgramCacheKey = () => code + blob;
  return noInk(material);
};

const UP = new THREE.Vector3(0, 0, 1);
// 一簇五片葉子，外型像毛筆點出來的。
function sprig() {
  const pos = []; const idx = [];
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2 + 0.3; const [c, s] = [Math.cos(a), Math.sin(a)]; const long = 0.5 + (k % 2) * 0.12; const n = pos.length / 3;
    [[0, 0, 0], [long * 0.5, 0.15, 0.05], [long, 0, -0.03], [long * 0.5, -0.15, 0.05]].forEach(([x, y, z]) => pos.push(x * c - y * s, x * s + y * c, z));
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function leafCollector() {
  const items = []; const rnd = seeded(77);
  const cover = (center, radii, count, size, hue) => {
    const c = new THREE.Vector3(...center); const r3 = new THREE.Vector3(...radii);
    for (let i = 0; i < count; i += 1) {
      const y = 1 - 2 * (i + 0.5) / count; const a = i * 2.39996; const r = Math.sqrt(1 - y * y);
      const n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const p = n.clone().multiply(r3).multiplyScalar(0.9 + rnd() * 0.18).add(c);
      const dir = n.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.5 - 0.1, rnd() - 0.5).multiplyScalar(0.7)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, dir).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6.3));
      const s = size * (0.75 + rnd() * 0.6);
      const tone = rnd();
      items.push({ m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s)), n: n.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.34)).normalize(), c: new THREE.Color().setHSL(hue + tone * 0.03 - 0.012, 0.42 + tone * 0.1, 0.27 + 0.09 * ((y + 1) / 2) + tone * 0.045) });
    }
  };
  const build = () => {
    const g = sprig();
    g.setAttribute('outward', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(({ n }) => n.toArray())), 3));
    const material = windy(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }),
      'transformed += vec3(sin(uTime*1.5+instanceMatrix[3].x*1.7+instanceMatrix[3].z), cos(uTime*1.2+instanceMatrix[3].y*2.1), sin(uTime*1.8+instanceMatrix[3].z*1.6)) * .05;', true);
    const inst = new THREE.InstancedMesh(g, material, items.length);
    items.forEach(({ m, c }, i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, c); });
    inst.castShadow = true;
    inst.frustumCulled = false;
    return inst;
  };
  return { cover, build };
}

const inner = noInk(new THREE.MeshStandardMaterial({ color: '#2f5a3a', roughness: 1 }));
const bark = mat('#7a5a48', { roughness: 0.95 });
function tree(leaves, [x, z, s, hue], rnd) {
  const lean = (rnd() - 0.5) * 0.14;
  const trunk = lathe([[0.3, 0], [0.2, 0.16], [0.15, 0.7], [0.135, 1.6], [0.1, 2.6], [0, 2.7]], bark, 9);
  trunk.rotation.z = lean;
  const branch = [-1, 1].map((d) => { const b = lathe([[0.085, 0], [0.055, 0.9], [0, 0.95]], bark, 7); b.position.set(-lean * 1.7, 1.7, 0); b.rotation.set(0.3 * d, 0, -0.75 * d); return b; });
  const blobs = [[0, 3.35, 0, 1.0], [0.92, 2.8, 0.25, 0.74], [-0.9, 2.95, -0.1, 0.78], [0.28, 2.8, 0.82, 0.68], [-0.25, 2.85, -0.8, 0.68], [0.2, 4.1, 0.05, 0.7], [-0.5, 3.75, 0.45, 0.62]];
  const cores = blobs.map(([a, b, c, r]) => { const m = mesh(new THREE.SphereGeometry(r * 0.84, 14, 10), inner, [a, b, c]); m.scale.y = 0.88; return m; });
  blobs.forEach(([a, b, c, r]) => leaves.cover([x + a * s, b * s, z + c * s], [r * s, r * 0.9 * s, r * s], Math.round(150 * r * r + 40), 0.4 * s, hue));
  const g = group(trunk, ...branch, ...cores);
  g.scale.setScalar(s);
  return at(g, x, 0, z, 0);
}
function hedge(leaves, x, z, w) {
  const n = Math.round(w / 0.55);
  const boxes = Math.round(w / 2.6); const long = w / boxes;
  const pots = Array.from({ length: boxes }, (_, i) => mesh(new THREE.BoxGeometry(long - 0.06, 0.34, 0.72), mat('#8b8790', { roughness: 0.95 }), [x - w / 2 + long * (i + 0.5), 0.17, z]));
  return [...pots, ...Array.from({ length: n }, (_, i) => {
    const px = x - w / 2 + (i + 0.5) * (w / n);
    leaves.cover([px, 0.62, z], [0.4, 0.4, 0.36], 42, 0.3, 0.29);
    const core = mesh(new THREE.SphereGeometry(0.33, 12, 9), inner, [px, 0.58, z]);
    core.scale.set(1.1, 1, 0.9);
    return core;
  })];
}

function grass(allowed) {
  const rnd = seeded(5); const pos = []; const col = []; const nor = [];
  for (let b = 0; b < 5; b += 1) {
    const a = b * 1.26 + 0.4; const h = 0.12 + (b % 3) * 0.04; const lean = 0.05 + (b % 2) * 0.05; const r = 0.04; const [dx, dz] = [Math.cos(a), Math.sin(a)];
    pos.push(dx * r - dz * 0.02, 0, dz * r + dx * 0.02, dx * r + dz * 0.02, 0, dz * r - dx * 0.02, dx * (r + lean), h, dz * (r + lean));
    [0.7, 0.7, 1.15].forEach((v) => col.push(v, v, v)); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  [['position', pos], ['color', col], ['normal', nor]].forEach(([k, v]) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)));
  const material = windy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
    'float gust = sin(uTime*1.6+instanceMatrix[3].x*.7+instanceMatrix[3].z*.5); transformed.x += (gust*.35+.2*sin(uTime*3.1+instanceMatrix[3].x*3.)) * position.y * .55;');
  // 草長成一叢一叢，中間留出乾淨的草皮。
  const thick = (x, z) => Math.sin(x * 0.9 + z * 0.4) * Math.cos(z * 1.1 - x * 0.35) + 0.25;
  const spots = Array.from({ length: 26000 }, () => [(rnd() - 0.5) * 56, 10.75 + rnd() * 11.6]).filter(([x, z]) => allowed(x, z) && rnd() < thick(x, z));
  const inst = new THREE.InstancedMesh(g, material, spots.length); const o = new THREE.Object3D(); const c = new THREE.Color();
  spots.forEach(([x, z], i) => {
    o.position.set(x, 0, z); o.rotation.y = rnd() * 6.3; o.scale.setScalar(0.8 + rnd() * 0.8); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    inst.setColorAt(i, c.setHSL(0.25 + rnd() * 0.035, 0.46, 0.3 + thick(x, z) * 0.05 + rnd() * 0.06));
  });
  inst.receiveShadow = true; inst.frustumCulled = false;
  return inst;
}
function flowers(allowed) {
  const rnd = seeded(91);
  const shape = new THREE.Shape(Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; const r = 0.07 * (0.6 + 0.4 * Math.abs(Math.cos(a * 2.5))); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
  const petals = new THREE.ShapeGeometry(shape); petals.rotateX(-Math.PI / 2);
  const clusters = Array.from({ length: 34 }, () => [(rnd() - 0.5) * 48, 11.2 + rnd() * 9, Math.floor(rnd() * 3)]);
  const spots = clusters.flatMap(([cx, cz, k]) => Array.from({ length: 6 }, () => [cx + (rnd() - 0.5) * 1.3, cz + (rnd() - 0.5) * 0.9, k])).filter(([x, z]) => allowed(x, z));
  const tones = ['#fffaf0', '#ff8fb0', '#ffd04a'].map((v) => new THREE.Color(v));
  const head = new THREE.InstancedMesh(petals, noInk(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 })), spots.length);
  const o = new THREE.Object3D();
  spots.forEach(([x, z, k], i) => { o.position.set(x, 0.17 + rnd() * 0.07, z); o.rotation.set((rnd() - 0.2) * 0.7, rnd() * 6, (rnd() - 0.5) * 0.5); o.scale.setScalar(0.9 + rnd() * 0.6); o.updateMatrix(); head.setMatrixAt(i, o.matrix); head.setColorAt(i, tones[k]); });
  head.receiveShadow = true; head.frustumCulled = false;
  return head;
}

export function buildNature(root, { trees, hedges, allowed }) {
  const rnd = seeded(3); const leaves = leafCollector();
  const solid = [...trees.map((t) => tree(leaves, t, rnd)), ...hedges.flatMap((h) => hedge(leaves, ...h))];
  root.add(leaves.build(), grass(allowed), flowers(allowed));
  return solid;
}

/* ---------- 鴿子：靠近會飛走，過一陣子再回來 ---------- */
function pigeon(tone) {
  const wing = (s) => {
    const shape = new THREE.Shape([[0, -0.07], [0.2, -0.1], [0.3, -0.03], [0.2, 0.06], [0, 0.07]].map(([x, y]) => new THREE.Vector2(x * s, y)));
    const m = mesh(new THREE.ShapeGeometry(shape), mat('#8d97a3', { side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    return at(group(m), s * 0.05, 0.17, 0);
  };
  const wings = [wing(-1), wing(1)];
  const head = at(group(ball(0.045, [0, 0, 0], '#5b6c74'), ball(0.016, [0, -0.005, 0.045], '#d9a05a', [0.7, 0.7, 1.7]), ...[-1, 1].map((s) => ball(0.009, [s * 0.034, 0.012, 0.022], '#e2622f'))), 0, 0.23, 0.11);
  const g = group(ball(0.1, [0, 0.13, 0], tone, [0.78, 0.8, 1.35]), ball(0.055, [0, 0.185, 0.085], '#6f8c86'), ball(0.06, [0, 0.13, -0.16], '#6b7682', [0.7, 0.3, 1.5]),
    ...[-0.03, 0.03].map((x) => ball(0.012, [x, 0.03, 0.01], '#d9705a', [1, 3, 1])), head, ...wings);
  return { g, head, wings };
}
export function buildPigeons(scene) {
  const homes = [[-2.6, 12.3], [-3.3, 12.8], [-2.9, 13.6], [-4.2, 12.1], [8.6, 11.6], [9.2, 12.2]];
  const flock = homes.map(([x, z], i) => {
    const p = pigeon(i % 3 ? '#a3abb5' : '#e4e2dd');
    at(p.g, x, 0, z, i * 1.7);
    scene.add(p.g);
    return { ...p, x, z, t: i * 0.7, away: 0, dir: 0 };
  });
  return (dt, player) => flock.forEach((b) => {
    b.t += dt;
    if (b.away <= 0) {
      const dx = b.g.position.x - player.x; const dz = b.g.position.z - player.z;
      if (Math.hypot(dx, dz) < 1.9) { b.away = 9 + Math.random() * 4; b.dir = Math.atan2(dx, dz * 0.4 - 0.6) + (Math.random() - 0.5); b.fly = 0; }
      const peck = Math.max(0, Math.sin(b.t * 1.4) - 0.55) * 2.2;
      b.head.position.set(0, 0.23 - peck * 0.15, 0.11 + peck * 0.05);
      b.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * 1.25; });
      return;
    }
    b.away -= dt; b.fly += dt;
    if (b.away <= 0) { at(b.g, b.x, 0, b.z, Math.random() * 6); return; }
    b.g.rotation.y = b.dir;
    b.g.position.x += Math.sin(b.dir) * dt * 5; b.g.position.z += Math.cos(b.dir) * dt * 5; b.g.position.y += dt * (2.2 + b.fly);
    b.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(b.t * 30) * 0.95; });
  });
}
