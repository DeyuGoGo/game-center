// 特效系統：GPU 粒子、地面衝擊波、刀光、閃電、光柱、動態光源。全部程序生成。
import * as THREE from 'three';

const MAX = 7000;

function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.05)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.9, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const SOFT = softTexture(), RING = ringTexture();

class Particles {
  constructor(scene, additive) {
    this.n = 0;
    this.p = new Float32Array(MAX * 3);
    this.v = new Float32Array(MAX * 3);
    this.c0 = new Float32Array(MAX * 3);
    this.c1 = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.max = new Float32Array(MAX);
    this.s0 = new Float32Array(MAX);
    this.s1 = new Float32Array(MAX);
    this.a0 = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.drag = new Float32Array(MAX);
    this.outC = new Float32Array(MAX * 3);
    this.outA = new Float32Array(MAX);
    this.outS = new Float32Array(MAX);
    const geo = new THREE.BufferGeometry();
    const attr = (arr, size) => new THREE.BufferAttribute(arr, size).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr(this.p, 3));
    geo.setAttribute('color', attr(this.outC, 3));
    geo.setAttribute('alpha', attr(this.outA, 1));
    geo.setAttribute('size', attr(this.outS, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: SOFT }, uScale: { value: 400 } },
      vertexShader: `
        attribute float alpha; attribute float size; attribute vec3 color;
        varying float vA; varying vec3 vC; uniform float uScale;
        void main() {
          vA = alpha; vC = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uTex; varying float vA; varying vec3 vC;
        void main() { vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC * t.rgb, t.a * vA); }`,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 20 : 10;
    scene.add(this.points);
  }

  spawn(o) {
    if (this.n >= MAX) return;
    const i = this.n++, i3 = i * 3;
    this.p[i3] = o.x; this.p[i3 + 1] = o.y; this.p[i3 + 2] = o.z;
    this.v[i3] = o.vx ?? 0; this.v[i3 + 1] = o.vy ?? 0; this.v[i3 + 2] = o.vz ?? 0;
    const c0 = o.c0, c1 = o.c1 ?? o.c0;
    this.c0[i3] = c0.r; this.c0[i3 + 1] = c0.g; this.c0[i3 + 2] = c0.b;
    this.c1[i3] = c1.r; this.c1[i3 + 1] = c1.g; this.c1[i3 + 2] = c1.b;
    this.life[i] = this.max[i] = o.life;
    this.s0[i] = o.s0; this.s1[i] = o.s1 ?? o.s0;
    this.a0[i] = o.a ?? 1;
    this.grav[i] = o.g ?? 0;
    this.drag[i] = o.drag ?? 0;
  }

  copy(from, to) {
    const f3 = from * 3, t3 = to * 3;
    for (let k = 0; k < 3; k++) {
      this.p[t3 + k] = this.p[f3 + k]; this.v[t3 + k] = this.v[f3 + k];
      this.c0[t3 + k] = this.c0[f3 + k]; this.c1[t3 + k] = this.c1[f3 + k];
    }
    this.life[to] = this.life[from]; this.max[to] = this.max[from];
    this.s0[to] = this.s0[from]; this.s1[to] = this.s1[from]; this.a0[to] = this.a0[from];
    this.grav[to] = this.grav[from]; this.drag[to] = this.drag[from];
  }

  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.copy(--this.n, i); i--; continue; }
      const i3 = i * 3, damp = Math.max(0, 1 - this.drag[i] * dt);
      this.v[i3] *= damp; this.v[i3 + 1] = this.v[i3 + 1] * damp - this.grav[i] * dt; this.v[i3 + 2] *= damp;
      this.p[i3] += this.v[i3] * dt; this.p[i3 + 1] += this.v[i3 + 1] * dt; this.p[i3 + 2] += this.v[i3 + 2] * dt;
      if (this.p[i3 + 1] < 0.02 && this.grav[i] > 0) { this.p[i3 + 1] = 0.02; this.v[i3 + 1] *= -0.3; this.v[i3] *= 0.6; this.v[i3 + 2] *= 0.6; }
      const t = 1 - this.life[i] / this.max[i];
      const fade = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      this.outA[i] = this.a0[i] * fade;
      this.outS[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      for (let k = 0; k < 3; k++) this.outC[i3 + k] = this.c0[i3 + k] + (this.c1[i3 + k] - this.c0[i3 + k]) * t;
    }
    const geo = this.points.geometry;
    for (const name of ['position', 'color', 'alpha', 'size']) geo.attributes[name].needsUpdate = true;
    geo.setDrawRange(0, this.n);
  }
}

// 帶 alpha 的條帶材質（刀光、閃電）
function ribbonMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color.clone() }, uOpacity: { value: 1 }, uProgress: { value: 1 } },
    vertexShader: `attribute float aT; attribute float aEdge; varying float vT; varying float vEdge;
      void main() { vT = aT; vEdge = aEdge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uProgress; varying float vT; varying float vEdge;
      void main() {
        if (vT > uProgress) discard;
        float lead = smoothstep(uProgress - 0.65, uProgress, vT);
        float edge = 1.0 - abs(vEdge * 2.0 - 1.0);
        gl_FragColor = vec4(uColor * (0.6 + edge), lead * edge * uOpacity);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
export const COLORS = {
  white: col('#ffffff', 1.4), gold: col('#ffd36a', 2.2), fire: col('#ff8a2a', 2.8), ember: col('#ff4a1a', 1.8), smoke: col('#3a3430'),
  dust: col('#9a8a6a'), violet: col('#a98bff', 3.2), violetCore: col('#efe6ff', 4), jade: col('#5dffa0', 3), shadow: col('#b05cff', 2.8),
  blood: col('#ff3a3a', 1.6), blue: col('#6cc8ff', 2.2), heal: col('#7dff8a', 1.8), spark: col('#fff2c0', 2.4), red: col('#ff3b2a', 2),
};

export class Fx {
  constructor(scene, camera, rig) {
    this.scene = scene;
    this.camera = camera;
    this.rig = rig;
    this.add = new Particles(scene, true);
    this.norm = new Particles(scene, false);
    this.items = [];
    this.lights = Array.from({ length: 4 }, () => {
      const l = new THREE.PointLight('#ffffff', 0, 8, 2);
      scene.add(l);
      return { light: l, life: 0, max: 1, peak: 0 };
    });
    this.time = 0;
  }

  setScale(height, fov) {
    const s = height / (2 * Math.tan((fov * Math.PI) / 360));
    this.add.material.uniforms.uScale.value = s;
    this.norm.material.uniforms.uScale.value = s;
  }

  shake(amount) { this.rig.shake = Math.min(1.4, this.rig.shake + amount); }

  light(x, y, z, color, intensity, life = 0.25, distance = 7) {
    const slot = this.lights.reduce((a, b) => (a.life < b.life ? a : b));
    slot.light.position.set(x, y, z);
    slot.light.color.set(color);
    slot.light.distance = distance;
    slot.peak = intensity;
    slot.life = slot.max = life;
  }

  // ---- 粒子預設 ----
  sparks(x, y, z, color, n = 12, speed = 4, life = 0.4, size = 0.12) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = speed * (0.4 + Math.random() * 0.8);
      const r = Math.sqrt(1 - u * u);
      this.add.spawn({ x, y, z, vx: Math.cos(a) * r * s, vy: Math.abs(u) * s * 0.8 + 1, vz: Math.sin(a) * r * s, life: life * (0.6 + Math.random() * 0.6), s0: size, s1: size * 0.3, c0: color, c1: COLORS.ember, g: 9, drag: 2 });
    }
  }

  glow(x, y, z, color, size = 1, life = 0.25) {
    this.add.spawn({ x, y, z, life, s0: size, s1: size * 1.6, c0: color, a: 1 });
  }

  smoke(x, y, z, n = 8, spread = 0.5, size = 0.8, color = COLORS.smoke, life = 1.4) {
    for (let i = 0; i < n; i++) {
      this.norm.spawn({ x: x + (Math.random() - 0.5) * spread, y: y + Math.random() * 0.2, z: z + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 0.6, vy: 0.6 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.6, life: life * (0.7 + Math.random() * 0.6), s0: size * 0.5, s1: size * 1.6, c0: color, a: 0.55, drag: 1 });
    }
  }

  dust(x, z, radius = 1, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      this.norm.spawn({ x: x + Math.cos(a) * radius * 0.3, y: 0.08, z: z + Math.sin(a) * radius * 0.3, vx: Math.cos(a) * radius * 2.2, vy: 0.4 + Math.random() * 0.5, vz: Math.sin(a) * radius * 2.2, life: 0.7 + Math.random() * 0.5, s0: 0.35, s1: 1.1, c0: COLORS.dust, a: 0.6, drag: 3 });
    }
  }

  fire(x, y, z, scale = 1, n = 3) {
    for (let i = 0; i < n; i++) {
      this.add.spawn({ x: x + (Math.random() - 0.5) * 0.25 * scale, y, z: z + (Math.random() - 0.5) * 0.25 * scale, vx: (Math.random() - 0.5) * 0.3, vy: 1.2 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.3, life: 0.35 + Math.random() * 0.3, s0: 0.38 * scale, s1: 0.08, c0: COLORS.fire, c1: COLORS.ember, a: 0.9 });
    }
  }

  rise(x, y, z, color, n = 16, radius = 0.6, speed = 2.2, life = 0.9, size = 0.14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius;
      this.add.spawn({ x: x + Math.cos(a) * r, y: y + Math.random() * 0.4, z: z + Math.sin(a) * r, vy: speed * (0.5 + Math.random()), life: life * (0.6 + Math.random() * 0.6), s0: size, s1: size * 0.2, c0: color, a: 1 });
    }
  }

  swirl(x, y, z, color, n = 24, radius = 0.8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.add.spawn({ x: x + Math.cos(a) * radius, y: y + Math.random() * 1.2, z: z + Math.sin(a) * radius, vx: -Math.sin(a) * 2 - Math.cos(a) * 0.8, vy: 0.8, vz: Math.cos(a) * 2 - Math.sin(a) * 0.8, life: 0.6, s0: 0.16, s1: 0.04, c0: color, a: 1 });
    }
  }

  debris(x, y, z, n = 18, color = col('#6a5a48'), power = 5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.norm.spawn({ x, y, z, vx: Math.cos(a) * power * Math.random(), vy: 2 + Math.random() * power, vz: Math.sin(a) * power * Math.random(), life: 1 + Math.random() * 0.8, s0: 0.22, s1: 0.18, c0: color, a: 1, g: 14, drag: 0.5 });
    }
  }

  trail(x, y, z, color, size = 0.25, life = 0.25) {
    this.add.spawn({ x, y, z, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3, vz: (Math.random() - 0.5) * 0.3, life, s0: size, s1: size * 0.2, c0: color, a: 0.9 });
  }

  // ---- 網格特效 ----
  push(obj, life, update) {
    this.scene.add(obj);
    this.items.push({ obj, life, max: life, update });
  }

  shockwave(x, z, radius, color = COLORS.gold, life = 0.45, y = 0.05) {
    const mat = new THREE.MeshBasicMaterial({ map: RING, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    this.push(m, life, t => { const s = radius * (0.25 + 0.75 * Math.sqrt(t)); m.scale.set(s, s, 1); mat.opacity = 1 - t; });
  }

  disk(x, z, radius, color, life, { from = 1, to = 1, opacity = 0.5, additive = true, y = 0.04, tex = SOFT } = {}) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    this.push(m, life, t => { const s = radius * (from + (to - from) * t); m.scale.set(s, s, 1); mat.opacity = opacity * (t > 0.7 ? (1 - t) / 0.3 : 1); });
    return m;
  }

  scorch(x, z, radius) {
    this.disk(x, z, radius, col('#000000'), 4, { opacity: 0.55, additive: false, y: 0.03 });
  }

  telegraph(x, z, radius, color, duration) {
    this.disk(x, z, radius, color, duration, { tex: RING, opacity: 0.9, y: 0.05 });
    this.disk(x, z, radius, color, duration, { from: 0.05, to: 1, opacity: 0.35, y: 0.06 });
  }

  pillar(x, z, color, height = 5, radius = 0.6, life = 0.9) {
    const mat = new THREE.MeshBasicMaterial({ map: SOFT, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.2, height, 16, 1, true), mat);
    m.position.set(x, height / 2, z);
    this.push(m, life, t => { m.scale.set(1 - t * 0.6, 1, 1 - t * 0.6); mat.opacity = (1 - t) * 0.85; m.rotation.y += 0.05; });
  }

  slash(x, y, z, angle, color, radius = 0.9, life = 0.22, tilt = 0) {
    const seg = 20, arc = Math.PI * 1.1, pos = [], aT = [], aEdge = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = -arc / 2 + (arc * i) / seg, w = 0.18 + 0.32 * Math.sin((i / seg) * Math.PI);
      for (const [r, e] of [[radius - w * radius * 0.5, 0], [radius + w * radius * 0.2, 1]]) {
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
        aT.push(i / seg);
        aEdge.push(e);
      }
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
    geo.setIndex(idx);
    const mat = ribbonMaterial(color);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.order = 'YXZ';
    m.rotation.set(tilt, angle, 0);
    this.push(m, life, t => { mat.uniforms.uProgress.value = Math.min(1.3, t * 2.4); mat.uniforms.uOpacity.value = 1 - Math.max(0, t - 0.45) / 0.55; });
  }

  // 閃電：鋸齒路徑，條帶面向鏡頭，壽命內重抖兩次製造閃爍。
  lightning(a, b, color = COLORS.violet, width = 0.09, life = 0.3, branches = true) {
    const build = () => {
      const pts = [], n = Math.max(6, Math.round(a.distanceTo(b) * 2.2));
      for (let i = 0; i <= n; i++) {
        const p = a.clone().lerp(b, i / n);
        if (i > 0 && i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.45));
        pts.push(p);
      }
      return pts;
    };
    const group = new THREE.Group();
    const strands = [[build(), width * 3.2, color, 0.45], [null, width, COLORS.violetCore, 1]];
    strands[1][0] = strands[0][0];
    if (branches) {
      const base = strands[0][0];
      for (let k = 0; k < 2; k++) {
        const from = base[Math.floor(base.length * (0.3 + Math.random() * 0.4))];
        const to = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, -Math.random() * 1.2, (Math.random() - 0.5) * 1.6));
        const sub = [from];
        for (let i = 1; i <= 4; i++) sub.push(from.clone().lerp(to, i / 4).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3)));
        strands.push([sub, width * 1.2, color, 0.7]);
      }
    }
    const meshes = strands.map(([pts, w, c, o]) => {
      const mat = ribbonMaterial(c);
      mat.uniforms.uOpacity.value = o;
      const mesh = new THREE.Mesh(this.ribbonGeometry(pts, w), mat);
      mesh.userData = { pts, w, o };
      group.add(mesh);
      return mesh;
    });
    let rebuilt = 0;
    this.push(group, life, t => {
      if (t > (rebuilt + 1) * 0.33 && rebuilt < 2) {
        rebuilt += 1;
        const fresh = build();
        meshes.slice(0, 2).forEach(m => { m.geometry.dispose(); m.geometry = this.ribbonGeometry(fresh, m.userData.w); });
      }
      for (const m of meshes) m.material.uniforms.uOpacity.value = m.userData.o * (1 - t) * (Math.random() < 0.15 ? 0.4 : 1);
    });
  }

  ribbonGeometry(pts, width) {
    const pos = [], aT = [], aEdge = [], idx = [], cam = this.camera.position;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], r = pts[Math.max(0, i - 1)];
      const dir = q.clone().sub(r).normalize(), view = cam.clone().sub(p).normalize();
      const side = dir.cross(view).normalize().multiplyScalar(width);
      pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
      aT.push(0, 0);
      aEdge.push(0, 1);
      if (i < pts.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
    geo.setIndex(idx);
    return geo;
  }

  // 天雷：雲端劈下、地面衝擊、焦痕、光源、震動。
  skyBolt(x, z, radius, small = false) {
    const top = new THREE.Vector3(x + (Math.random() - 0.5) * 1.2, small ? 4 : 7, z + (Math.random() - 0.5) * 1.2);
    const ground = new THREE.Vector3(x, 0.05, z);
    this.lightning(top, ground, COLORS.violet, small ? 0.07 : 0.12, small ? 0.25 : 0.38);
    this.shockwave(x, z, radius * (small ? 1.2 : 1.6), COLORS.violet, 0.45);
    this.glow(x, 0.3, z, COLORS.violetCore, small ? 1.4 : 3, 0.25);
    this.sparks(x, 0.2, z, COLORS.violet, small ? 10 : 30, small ? 3 : 6, 0.5, 0.14);
    if (!small) { this.scorch(x, z, radius * 0.9); this.dust(x, z, radius, 22); }
    this.light(x, 2.5, z, '#b9a2ff', small ? 25 : 60, 0.3, small ? 5 : 9);
    this.shake(small ? 0.12 : 0.45);
  }

  update(dt) {
    this.time += dt;
    this.add.update(dt);
    this.norm.update(dt);
    for (const it of this.items) {
      it.life -= dt;
      const t = Math.min(1, 1 - it.life / it.max);
      it.update(t);
      if (it.life <= 0) {
        this.scene.remove(it.obj);
        it.obj.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      }
    }
    this.items = this.items.filter(it => it.life > 0);
    for (const l of this.lights) {
      l.life = Math.max(0, l.life - dt);
      l.light.intensity = l.peak * (l.life / l.max) ** 1.5;
    }
  }
}
