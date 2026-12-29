// 程序化低多邊形模型與動作：武將、足輕、投石車、山狼、箭櫓、本陣、泉、商人。
import * as THREE from 'three';
import * as D from '../data.js';
import { withFog } from './scene.js';

const ease = t => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const geoCache = new Map();
const cached = (key, make) => (geoCache.has(key) ? geoCache.get(key) : geoCache.set(key, make()).get(key));
const boxGeo = (w, h, d) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));

function palette() {
  const mats = [];
  const make = (color, o = {}) => {
    const m = withFog(new THREE.MeshStandardMaterial({
      color, flatShading: true, roughness: o.rough ?? 0.72, metalness: o.metal ?? 0,
      emissive: o.emissive ?? '#000000', emissiveIntensity: o.ei ?? 1, transparent: !!o.transparent, opacity: o.opacity ?? 1,
    }));
    m.userData.baseEmissive = m.emissive.clone();
    m.userData.baseIntensity = m.emissiveIntensity;
    mats.push(m);
    return m;
  };
  return { make, mats };
}

function mesh(geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

function limb(w, h, d, mat, footMat) {
  const g = new THREE.Group();
  mesh(boxGeo(w, h, d), mat, g, 0, -h / 2, 0);
  if (footMat) mesh(boxGeo(w * 1.12, h * 0.2, d * 1.45), footMat, g, 0, -h + h * 0.1, d * 0.22);
  return g;
}

// ---- 武器 ----
function spear(p, len, wood = '#6b4a2b') {
  const g = new THREE.Group();
  const pole = mesh(cached(`pole${len}`, () => new THREE.CylinderGeometry(0.02, 0.02, len, 5)), p.make(wood), g, 0, 0, len * 0.3);
  pole.rotation.x = Math.PI / 2;
  const tip = mesh(cached('tip', () => new THREE.ConeGeometry(0.045, 0.24, 4)), p.make('#d9dde3', { metal: 0.7, rough: 0.3 }), g, 0, 0, len * 0.8 + 0.1);
  tip.rotation.x = Math.PI / 2;
  return g;
}

function sword(p, len, color = '#dfe4ea', glow) {
  const g = new THREE.Group();
  mesh(boxGeo(0.035, 0.035, 0.18), p.make('#2b2320'), g, 0, 0, 0.02);
  mesh(boxGeo(0.12, 0.02, 0.03), p.make('#c9a24a', { metal: 0.6 }), g, 0, 0, 0.11);
  const blade = glow ? p.make(color, { emissive: glow, ei: 2.4, metal: 0.6 }) : p.make(color, { metal: 0.75, rough: 0.25 });
  mesh(boxGeo(0.03, 0.012, len), blade, g, 0, 0, 0.12 + len / 2);
  g.rotation.x = -0.25;
  return g;
}

function glaive(p) {
  const g = new THREE.Group();
  const pole = mesh(cached('gpole', () => new THREE.CylinderGeometry(0.028, 0.028, 2.1, 6)), p.make('#3b2a1c'), g, 0, 0, 0.55);
  pole.rotation.x = Math.PI / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.34, 0.12, 0.42, 0.62);
  shape.quadraticCurveTo(0.2, 0.42, 0.02, 0.36);
  shape.lineTo(0, 0);
  const blade = mesh(cached('gblade', () => new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false })), p.make('#e4e9ee', { metal: 0.8, rough: 0.2 }), g, 0.01, 0, 1.55);
  blade.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  mesh(cached('gring', () => new THREE.TorusGeometry(0.06, 0.02, 5, 8)), p.make('#2f8a4a', { emissive: '#1f6a3a', ei: 0.8 }), g, 0, 0, 1.52);
  return g;
}

function bow(p, size = 0.45) {
  const g = new THREE.Group();
  const arc = mesh(cached(`bow${size}`, () => new THREE.TorusGeometry(size, 0.022, 5, 14, Math.PI * 1.15)), p.make('#5a3a22'), g);
  arc.rotation.set(0, Math.PI / 2, Math.PI / 2 - Math.PI * 0.575);
  const string = mesh(cached(`str${size}`, () => new THREE.CylinderGeometry(0.004, 0.004, size * 1.95, 3)), p.make('#eae4d0'), g, 0, 0, -size * 0.28);
  string.rotation.x = 0;
  g.userData.string = string;
  return g;
}

function sickle(p) {
  const g = new THREE.Group();
  mesh(boxGeo(0.035, 0.035, 0.3), p.make('#3a2a1c'), g, 0, 0, 0.12);
  const blade = mesh(cached('sickle', () => new THREE.TorusGeometry(0.16, 0.018, 4, 10, Math.PI * 0.8)), p.make('#d9dfe6', { metal: 0.8, rough: 0.2 }), g, 0, 0.12, 0.27);
  blade.rotation.y = Math.PI / 2;
  return g;
}

// ---- 人形 ----
function humanoid(spec, team) {
  const p = palette();
  const teamColor = D.TEAMS[team].color;
  const skin = p.make(spec.skin ?? '#e0b08a');
  const cloth = p.make(spec.cloth ?? teamColor);
  const pants = p.make(spec.pants ?? '#3a3328');
  const boots = p.make(spec.boots ?? '#2a221c');
  const armor = p.make(spec.armor ?? '#5a5048', { metal: 0.35, rough: 0.5 });
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const legL = limb(0.13, 0.6, 0.15, pants, boots), legR = limb(0.13, 0.6, 0.15, pants, boots);
  legL.position.set(-0.11, 0.62, 0);
  legR.position.set(0.11, 0.62, 0);
  body.add(legL, legR);
  const torso = new THREE.Group();
  torso.position.y = 0.62;
  body.add(torso);
  mesh(boxGeo(0.42, 0.46, 0.26), cloth, torso, 0, 0.25, 0);
  if (spec.armored) {
    mesh(boxGeo(0.45, 0.28, 0.29), armor, torso, 0, 0.32, 0);
    mesh(boxGeo(0.5, 0.2, 0.32), armor, torso, 0, -0.02, 0);
  }
  if (spec.robe) mesh(cached('robe', () => new THREE.CylinderGeometry(0.24, 0.34, 0.5, 8)), p.make(spec.robe), torso, 0, -0.12, 0);
  mesh(boxGeo(0.44, 0.06, 0.28), p.make(spec.belt ?? '#2b2320'), torso, 0, 0.04, 0);
  const head = new THREE.Group();
  head.position.y = 0.52;
  torso.add(head);
  mesh(cached('head', () => new THREE.IcosahedronGeometry(0.15, 1)), skin, head, 0, 0.14, 0);
  mesh(boxGeo(0.12, 0.03, 0.02), p.make('#1a1410'), head, 0, 0.16, 0.135, false);
  const armL = limb(0.11, 0.44, 0.12, spec.armored ? armor : cloth), armR = limb(0.11, 0.44, 0.12, spec.armored ? armor : cloth);
  armL.position.set(-0.28, 0.44, 0);
  armR.position.set(0.28, 0.44, 0);
  torso.add(armL, armR);
  for (const arm of [armL, armR]) mesh(cached('hand', () => new THREE.IcosahedronGeometry(0.065, 0)), skin, arm, 0, -0.47, 0);
  if (spec.armored) for (const x of [-0.31, 0.31]) mesh(boxGeo(0.2, 0.06, 0.24), armor, torso, x, 0.46, 0);
  const handR = new THREE.Group(), handL = new THREE.Group();
  handR.position.y = -0.47;
  handL.position.y = -0.47;
  armR.add(handR);
  armL.add(handL);
  const parts = { root, body, torso, head, legL, legR, armL, armR, handL, handR, p, team };
  spec.dress?.(parts, p, teamColor);
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root, parts, mats: p.mats, height: 1.45, rig: 'human', style: spec.style ?? 'melee' };
}

const hat = {
  jingasa: (parts, p, color) => {
    const m = mesh(cached('jingasa', () => new THREE.ConeGeometry(0.32, 0.14, 8)), p.make(color), parts.head, 0, 0.3, 0);
    m.rotation.y = Math.PI / 8;
  },
  sashimono: (parts, p, color) => {
    const pole = mesh(cached('flagpole', () => new THREE.CylinderGeometry(0.012, 0.012, 1.0, 4)), p.make('#3a2a1a'), parts.torso, 0, 0.75, -0.16);
    pole.rotation.x = -0.08;
    mesh(boxGeo(0.01, 0.42, 0.24), p.make(color), parts.torso, 0, 1.0, -0.3).rotation.y = Math.PI / 2;
  },
};

const HERO_SPECS = {
  hanzo: {
    scale: 1.15, skin: '#d9a982', cloth: '#262c3c', pants: '#1c202b', boots: '#111318', armor: '#1b1e26', belt: '#7a1f1a',
    dress(parts, p) {
      mesh(cached('hood', () => new THREE.IcosahedronGeometry(0.172, 1)), p.make('#1c2030'), parts.head, 0, 0.17, -0.015);
      mesh(boxGeo(0.25, 0.1, 0.06), p.make('#141720'), parts.head, 0, 0.09, 0.12);
      mesh(boxGeo(0.16, 0.025, 0.02), p.make('#f1e6c8', { emissive: '#ffefc0', ei: 0.4 }), parts.head, 0, 0.17, 0.165, false);
      const scarf = new THREE.Group();
      scarf.position.set(0, 0.5, -0.14);
      parts.torso.add(scarf);
      const red = p.make('#c3352b');
      mesh(boxGeo(0.3, 0.08, 0.18), red, parts.torso, 0, 0.48, 0);
      parts.scarf = [mesh(boxGeo(0.07, 0.03, 0.42), red, scarf, -0.05, 0, -0.2), mesh(boxGeo(0.06, 0.03, 0.34), red, scarf, 0.06, -0.03, -0.16)];
      parts.scarfGroup = scarf;
      const back = sword(p, 0.7, '#cfd5dc');
      back.position.set(0.05, 0.3, -0.17);
      back.rotation.set(Math.PI * 0.62, 0, 0.5);
      parts.torso.add(back);
      parts.handR.add(sickle(p));
    },
  },
  huang: {
    scale: 1.2, skin: '#d7a47c', cloth: '#8c2a24', armored: true, armor: '#8a5a2c', pants: '#4a2a20', boots: '#2a1a12', belt: '#c9a24a',
    style: 'bow',
    dress(parts, p) {
      const white = p.make('#eeeae0');
      mesh(cached('bun', () => new THREE.IcosahedronGeometry(0.1, 0)), white, parts.head, 0, 0.32, -0.04);
      mesh(cached('hair', () => new THREE.IcosahedronGeometry(0.155, 1)), white, parts.head, 0, 0.18, -0.03);
      mesh(boxGeo(0.33, 0.04, 0.33), p.make('#8c2a24'), parts.head, 0, 0.22, 0);
      const beard = mesh(cached('beardW', () => new THREE.ConeGeometry(0.1, 0.42, 6)), white, parts.head, 0, -0.08, 0.1);
      beard.rotation.x = Math.PI + 0.25;
      const quiver = mesh(cached('quiver', () => new THREE.CylinderGeometry(0.07, 0.06, 0.45, 6)), p.make('#5a3a22'), parts.torso, 0.12, 0.35, -0.2);
      quiver.rotation.z = 0.3;
      for (let i = 0; i < 4; i++) mesh(boxGeo(0.015, 0.25, 0.015), p.make('#e8dcc0'), parts.torso, 0.06 + i * 0.03, 0.66, -0.2 - (i % 2) * 0.03).rotation.z = 0.3;
      const cape = mesh(boxGeo(0.46, 0.7, 0.03), p.make('#7a1f1a'), parts.torso, 0, 0.1, -0.17);
      cape.rotation.x = 0.12;
      parts.cape = cape;
      const b = bow(p, 0.55);
      parts.handL.add(b);
      parts.bow = b;
    },
  },
  guan: {
    scale: 1.35, skin: '#b8442e', cloth: '#2f6b3a', armored: true, armor: '#3e4c3c', pants: '#24432a', boots: '#1d1a14', belt: '#c9a24a', robe: '#2a6034',
    dress(parts, p) {
      const green = p.make('#2f7a40');
      mesh(boxGeo(0.3, 0.14, 0.3), green, parts.head, 0, 0.29, -0.01);
      mesh(boxGeo(0.12, 0.16, 0.1), green, parts.head, 0, 0.36, -0.1);
      const black = p.make('#141210');
      const beard = mesh(cached('beardB', () => new THREE.ConeGeometry(0.11, 0.62, 6)), black, parts.head, 0, -0.18, 0.1);
      beard.rotation.x = Math.PI + 0.18;
      mesh(boxGeo(0.2, 0.03, 0.03), black, parts.head, 0, 0.21, 0.14, false);
      const cape = mesh(boxGeo(0.5, 0.85, 0.03), p.make('#1f5a2c'), parts.torso, 0, 0.05, -0.18);
      cape.rotation.x = 0.1;
      parts.cape = cape;
      parts.handR.add(glaive(p));
    },
  },
  dosetsu: {
    scale: 1.25, skin: '#dcae88', cloth: '#5a3a7a', armored: true, armor: '#2e2440', pants: '#2a1f38', boots: '#15111c', belt: '#c9a24a',
    style: 'caster',
    dress(parts, p) {
      const lac = p.make('#231c30', { metal: 0.4, rough: 0.4 });
      const helm = mesh(cached('kabuto', () => new THREE.SphereGeometry(0.18, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2)), lac, parts.head, 0, 0.18, 0);
      helm.scale.y = 0.9;
      mesh(cached('shikoro', () => new THREE.CylinderGeometry(0.2, 0.28, 0.12, 8, 1, true)), lac, parts.head, 0, 0.14, -0.02);
      const crest = mesh(cached('crest', () => new THREE.TorusGeometry(0.16, 0.022, 4, 10, Math.PI)), p.make('#e9c45a', { metal: 0.8, rough: 0.25, emissive: '#7a5a10', ei: 0.6 }), parts.head, 0, 0.36, 0.12);
      crest.rotation.z = 0;
      mesh(boxGeo(0.16, 0.03, 0.02), p.make('#1a1410'), parts.head, 0, 0.1, 0.15, false);
      parts.handR.add(sword(p, 0.85, '#d8d0ff', '#8f6bff'));
      const cape = mesh(boxGeo(0.48, 0.75, 0.03), p.make('#40285a'), parts.torso, 0, 0.08, -0.18);
      cape.rotation.x = 0.1;
      parts.cape = cape;
    },
  },
};

function creepSpec(kind) {
  if (kind === 'melee') return { armored: true, armor: '#4a4038', dress: (parts, p, c) => { hat.jingasa(parts, p, '#2a2420'); hat.sashimono(parts, p, c); parts.handR.add(spear(p, 1.6)); } };
  return {
    style: 'bow', cloth: undefined,
    dress: (parts, p, c) => {
      hat.jingasa(parts, p, '#3a3028');
      hat.sashimono(parts, p, c);
      const b = bow(p, 0.42);
      parts.handL.add(b);
      parts.bow = b;
    },
  };
}

// ---- 投石車 ----
function catapult(team) {
  const p = palette(), root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const wood = p.make('#6b4a2b'), dark = p.make('#3a2818'), color = p.make(D.TEAMS[team].color);
  mesh(boxGeo(0.9, 0.18, 1.3), wood, body, 0, 0.42, 0);
  for (const x of [-0.4, 0.4]) mesh(boxGeo(0.08, 0.7, 0.08), dark, body, x, 0.85, -0.1);
  mesh(boxGeo(0.88, 0.08, 0.08), dark, body, 0, 1.2, -0.1);
  const wheels = [];
  for (const [x, z] of [[-0.5, 0.45], [0.5, 0.45], [-0.5, -0.45], [0.5, -0.45]]) {
    const w = mesh(cached('wheel', () => new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10)), dark, body, x, 0.28, z);
    w.rotation.z = Math.PI / 2;
    wheels.push(w);
  }
  const arm = new THREE.Group();
  arm.position.set(0, 0.6, 0.2);
  body.add(arm);
  mesh(boxGeo(0.08, 0.08, 1.3), wood, arm, 0, 0, -0.5);
  mesh(cached('basket', () => new THREE.CylinderGeometry(0.15, 0.1, 0.1, 8)), dark, arm, 0, 0.05, -1.12);
  mesh(boxGeo(0.02, 0.4, 0.3), color, body, 0.46, 0.85, 0.3);
  return { root, parts: { root, body, arm, wheels }, mats: p.mats, height: 1.4, rig: 'siege' };
}

// ---- 山狼 ----
function wolf(alpha) {
  const p = palette(), root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const fur = p.make(alpha ? '#3e3a40' : '#7a6f62'), belly = p.make(alpha ? '#2a262c' : '#b5a690');
  const s = alpha ? 1.35 : 1;
  mesh(boxGeo(0.32 * s, 0.3 * s, 0.75 * s), fur, body, 0, 0.5 * s, 0);
  mesh(boxGeo(0.26 * s, 0.12 * s, 0.6 * s), belly, body, 0, 0.36 * s, 0.02);
  const head = new THREE.Group();
  head.position.set(0, 0.62 * s, 0.42 * s);
  body.add(head);
  mesh(boxGeo(0.26 * s, 0.24 * s, 0.26 * s), fur, head);
  mesh(boxGeo(0.14 * s, 0.12 * s, 0.22 * s), belly, head, 0, -0.04 * s, 0.2 * s);
  for (const x of [-0.08, 0.08]) {
    mesh(cached('ear', () => new THREE.ConeGeometry(0.05, 0.12, 4)), fur, head, x * s, 0.17 * s, -0.04);
    mesh(boxGeo(0.04, 0.03, 0.02), p.make('#ffd36a', { emissive: alpha ? '#ff3b2a' : '#ffb84a', ei: alpha ? 3 : 1.2 }), head, x * s, 0.04 * s, 0.13 * s, false);
  }
  const legs = [];
  for (const [x, z] of [[-0.11, 0.26], [0.11, 0.26], [-0.11, -0.26], [0.11, -0.26]]) {
    const leg = limb(0.08 * s, 0.38 * s, 0.09 * s, fur);
    leg.position.set(x * s, 0.4 * s, z * s);
    body.add(leg);
    legs.push(leg);
  }
  const tail = mesh(boxGeo(0.07 * s, 0.07 * s, 0.35 * s), fur, body, 0, 0.6 * s, -0.5 * s);
  tail.rotation.x = 0.6;
  return { root, parts: { root, body, head, legs, tail }, mats: p.mats, height: 0.9 * s, rig: 'beast' };
}

// ---- 建築 ----
function tileRoof(p, w, h, color) {
  const m = mesh(cached(`roof${w},${h}`, () => new THREE.ConeGeometry(w, h, 4, 1)), p.make(color, { rough: 0.55 }), new THREE.Group());
  m.rotation.y = Math.PI / 4;
  return m;
}

function tower(team) {
  const p = palette(), root = new THREE.Group();
  const stone = p.make('#9a9384', { rough: 0.95 }), wood = p.make('#8a5e36'), dark = p.make('#4a3220'), roof = '#56606c';
  mesh(cached('tbase', () => new THREE.CylinderGeometry(0.85, 1.05, 1.3, 8)), stone, root, 0, 0.65, 0);
  mesh(boxGeo(1.25, 1.5, 1.25), wood, root, 0, 2.05, 0);
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) mesh(boxGeo(0.12, 1.6, 0.12), dark, root, x, 2.05, z);
  mesh(boxGeo(1.6, 0.12, 1.6), dark, root, 0, 2.85, 0);
  const r1 = tileRoof(p, 1.35, 0.55, roof);
  r1.position.y = 3.2;
  root.add(r1);
  const r2 = tileRoof(p, 0.75, 0.6, roof);
  r2.position.y = 3.7;
  root.add(r2);
  mesh(boxGeo(0.5, 0.5, 0.02), p.make('#14100c', { emissive: '#ffae4a', ei: 0.9 }), root, 0, 2.2, 0.63, false);
  const pole = mesh(cached('tpole', () => new THREE.CylinderGeometry(0.03, 0.03, 1.4, 4)), dark, root, 0.7, 3.6, 0.7);
  pole.rotation.z = 0.05;
  const flag = mesh(boxGeo(0.02, 0.8, 0.5), p.make(D.TEAMS[team].color), root, 0.7, 3.9, 0.45);
  return { root, parts: { root, flag }, mats: p.mats, height: 4.4, rig: 'building', topY: 2.9 };
}

function castle(team) {
  const p = palette(), root = new THREE.Group();
  const stone = p.make('#9a9486', { rough: 0.95 }), wall = p.make('#f2ece0', { rough: 0.8 }), roof = '#5a6878', gold = p.make('#e2bb52', { metal: 0.8, rough: 0.3, emissive: '#6a4a10', ei: 0.5 });
  const plinth = mesh(cached('plinth', () => new THREE.CylinderGeometry(2.0, 2.5, 1.1, 4)), stone, root, 0, 0.55, 0);
  plinth.rotation.y = Math.PI / 4;
  const tiers = [[2.4, 1.1, 1.65], [1.75, 0.95, 2.95], [1.15, 0.8, 4.05]];
  for (const [w, h, y] of tiers) {
    mesh(boxGeo(w, h, w), wall, root, 0, y, 0);
    const r = tileRoof(p, w * 0.95, 0.65, roof);
    r.position.y = y + h / 2 + 0.25;
    root.add(r);
    for (const x of [-w / 2.6, w / 2.6]) mesh(boxGeo(0.22, 0.28, 0.02), p.make('#1a1a20'), root, x, y, w / 2 + 0.01, false);
  }
  for (const x of [-0.35, 0.35]) mesh(boxGeo(0.12, 0.3, 0.2), gold, root, x, 5.1, 0);
  const banners = [];
  for (const [x, z] of [[-1.9, 1.9], [1.9, 1.9], [-1.9, -1.9], [1.9, -1.9]]) {
    mesh(cached('bpole', () => new THREE.CylinderGeometry(0.04, 0.04, 2.6, 4)), p.make('#3a2a1c'), root, x, 1.3, z);
    banners.push(mesh(boxGeo(0.03, 1.1, 0.5), p.make(D.TEAMS[team].color), root, x, 2.0, z - 0.26));
  }
  const core = mesh(cached('core', () => new THREE.OctahedronGeometry(0.35, 0)), p.make(D.TEAMS[team].color, { emissive: D.TEAMS[team].color, ei: 2.2 }), root, 0, 5.75, 0, false);
  return { root, parts: { root, banners, core }, mats: p.mats, height: 6.4, rig: 'building', topY: 5.6 };
}

function fountain(team) {
  const p = palette(), root = new THREE.Group();
  mesh(cached('fbase', () => new THREE.CylinderGeometry(1.1, 1.25, 0.35, 12)), p.make('#9a958a'), root, 0, 0.17, 0);
  mesh(cached('fwater', () => new THREE.CylinderGeometry(0.95, 0.95, 0.06, 12)), p.make('#3a8aa8', { emissive: team ? '#c8442a' : '#1f7ab8', ei: 0.55 }), root, 0, 0.37, 0, false);
  mesh(cached('fpillar', () => new THREE.CylinderGeometry(0.16, 0.22, 1.1, 6)), p.make('#b5ad9a'), root, 0, 0.9, 0);
  mesh(cached('forb', () => new THREE.IcosahedronGeometry(0.22, 1)), p.make('#ffffff', { emissive: team ? '#ff8a6a' : '#7fd6ff', ei: 1.4 }), root, 0, 1.6, 0, false);
  return { root, parts: { root }, mats: p.mats, height: 1.8, rig: 'building', topY: 1.6 };
}

function shop() {
  const p = palette(), root = new THREE.Group();
  const wood = p.make('#6b4a2b'), cloth = p.make('#d9b25a'), crate = p.make('#8a6a3e');
  for (const [x, z] of [[-0.7, -0.5], [0.7, -0.5], [-0.7, 0.5], [0.7, 0.5]]) mesh(boxGeo(0.1, 1.4, 0.1), wood, root, x, 0.7, z);
  const awn = mesh(boxGeo(1.7, 0.06, 1.3), cloth, root, 0, 1.45, 0.1);
  awn.rotation.x = 0.18;
  mesh(boxGeo(1.4, 0.5, 0.5), wood, root, 0, 0.25, 0.3);
  mesh(boxGeo(0.4, 0.4, 0.4), crate, root, -0.9, 0.2, -0.6);
  mesh(boxGeo(0.35, 0.35, 0.35), crate, root, -0.75, 0.55, -0.55).rotation.y = 0.4;
  mesh(cached('barrel', () => new THREE.CylinderGeometry(0.2, 0.2, 0.45, 8)), p.make('#5a3a22'), root, 0.95, 0.22, -0.5);
  mesh(cached('lantern', () => new THREE.IcosahedronGeometry(0.1, 0)), p.make('#ffcc6a', { emissive: '#ff9a3a', ei: 3 }), root, 0.7, 1.25, 0.65, false);
  return { root, parts: { root }, mats: p.mats, height: 1.6, rig: 'building', topY: 1.4 };
}

export function createModel(u) {
  let m;
  if (u.kind === 'hero') {
    const spec = HERO_SPECS[u.heroKey];
    m = humanoid(spec, u.team);
    m.root.scale.setScalar(spec.scale);
    m.height *= spec.scale;
  } else if (u.kind === 'melee' || u.kind === 'ranged') {
    m = humanoid(creepSpec(u.kind), u.team);
    m.root.scale.setScalar(0.92);
    m.height *= 0.92;
  } else if (u.kind === 'siege') m = catapult(u.team);
  else if (u.kind === 'wolf' || u.kind === 'alpha') m = wolf(u.kind === 'alpha');
  else if (u.kind === 'tower') m = tower(u.team);
  else if (u.kind === 'base') m = castle(u.team);
  else if (u.kind === 'fountain') m = fountain(u.team);
  else m = shop();
  m.walk = Math.random() * 10;
  m.flash = 0;
  m.baseScale = m.root.scale.x;
  return m;
}

const FLASH = new THREE.Color(1, 0.95, 0.85);
export function flashModel(m, amount = 1) { m.flash = Math.max(m.flash, amount); }

function applyFlash(m, dt) {
  if (m.flash <= 0 && !m.flashing) return;
  m.flash = Math.max(0, m.flash - dt * 13);
  m.flashing = m.flash > 0;
  for (const mat of m.mats) {
    mat.emissive.copy(mat.userData.baseEmissive).lerp(FLASH, m.flash * 0.45);
    mat.emissiveIntensity = mat.userData.baseIntensity + m.flash * 0.3;
  }
}

// 人形動作：走路、普攻（前搖／收招）、施法、暈眩。
function animateHuman(m, u, time, moved, dt) {
  const P = m.parts;
  m.walk += moved * 9.5;
  const walking = moved > 0.0005;
  const swing = walking ? Math.sin(m.walk) : 0;
  P.legL.rotation.x = swing * 0.7;
  P.legR.rotation.x = -swing * 0.7;
  P.body.position.y = walking ? Math.abs(Math.cos(m.walk)) * 0.05 : Math.sin(time * 2) * 0.008;
  let armR = walking ? swing * 0.5 : Math.sin(time * 1.6) * 0.04, armL = walking ? -swing * 0.5 : -Math.sin(time * 1.6) * 0.04;
  let twist = 0, lean = walking ? 0.08 : 0, armRz = 0, armLz = 0;
  const a = u.attack;
  if (a) {
    const wind = ease((time - a.start) / Math.max(0.05, a.hitAt - a.start));
    const after = ease((time - a.hitAt) / 0.2);
    if (m.style === 'bow') {
      armL = -1.5;
      armR = -1.45 + (time < a.hitAt ? wind * 0.15 : 0);
      armRz = time < a.hitAt ? -0.25 * wind : 0;
      twist = -0.35;
    } else if (m.style === 'caster') {
      armR = time < a.hitAt ? -0.6 - wind * 1.8 : -2.4 + after * 1.0;
      armL = -0.3;
      twist = time < a.hitAt ? -0.2 * wind : 0.15;
    } else {
      armR = time < a.hitAt ? -wind * 2.5 : -2.5 + after * 3.3;
      twist = time < a.hitAt ? -0.3 * wind : -0.3 + after * 0.55;
      lean = time < a.hitAt ? -0.05 : 0.18 * (1 - after * 0.5);
    }
  }
  if (u.cast || u.channel) {
    if (u.channel?.kind === 'dingjun') { armL = -1.5; armR = -1.3; armRz = -0.3; twist = -0.4; }
    else if (u.channel?.kind === 'scroll') { armL = -2.6; armR = -2.6; }
    else { armL = -2.2; armR = -2.5; lean = -0.1; }
  }
  if (u.stunUntil > time && u.airUntil <= time) { P.head.rotation.z = Math.sin(time * 9) * 0.25; armL = 0.3; armR = 0.3; lean = 0.15; }
  else P.head.rotation.z *= 0.8;
  P.armR.rotation.x += (armR - P.armR.rotation.x) * Math.min(1, dt * 22);
  P.armL.rotation.x += (armL - P.armL.rotation.x) * Math.min(1, dt * 22);
  P.armR.rotation.z = armRz;
  P.armL.rotation.z = armLz;
  P.torso.rotation.y += (twist - P.torso.rotation.y) * Math.min(1, dt * 18);
  P.body.rotation.x += (lean - P.body.rotation.x) * Math.min(1, dt * 10);
  if (P.scarf) P.scarfGroup.rotation.x = 0.3 + Math.sin(time * 7) * 0.15 + (walking ? 0.4 : 0);
  if (P.cape) P.cape.rotation.x = 0.1 + (walking ? 0.35 : 0) + Math.sin(time * 3) * 0.04;
}

function animateBeast(m, u, time, moved) {
  const P = m.parts;
  m.walk += moved * 12;
  const walking = moved > 0.0005;
  P.legs.forEach((leg, i) => { leg.rotation.x = walking ? Math.sin(m.walk + (i % 2 ? Math.PI : 0) + (i > 1 ? 1.2 : 0)) * 0.8 : 0; });
  P.tail.rotation.y = Math.sin(time * 6) * 0.4;
  let lunge = 0;
  if (u.attack) lunge = time < u.attack.hitAt ? -0.1 : Math.max(0, 0.25 - (time - u.attack.hitAt) * 1.2);
  P.body.position.z = lunge;
  P.head.rotation.x = u.attack && time < u.attack.hitAt ? -0.3 : 0;
  P.body.position.y = walking ? Math.abs(Math.sin(m.walk)) * 0.05 : 0;
}

function animateSiege(m, u, time, moved) {
  const P = m.parts;
  for (const w of P.wheels) w.rotation.x -= moved * 4;
  const a = u.attack;
  P.arm.rotation.x = a ? (time < a.hitAt ? -0.4 * ease((time - a.start) / (a.hitAt - a.start)) : 1.1 - Math.min(1.1, (time - a.hitAt) * 1.5)) : 0;
}

export function animateModel(m, u, time, moved, dt) {
  applyFlash(m, dt);
  if (!u.alive && m.rig !== 'building') {
    const t = time - u.diedAt;
    if (m.rig === 'beast' || m.rig === 'siege') m.parts.body.rotation.z = Math.min(Math.PI / 2, t * 6);
    else m.parts.body.rotation.x = -Math.min(Math.PI / 2, t * 5);
    m.root.position.y -= Math.max(0, t - 2) * 0.4;
    return;
  }
  if (m.rig === 'human') animateHuman(m, u, time, moved, dt);
  else if (m.rig === 'beast') animateBeast(m, u, time, moved);
  else if (m.rig === 'siege') animateSiege(m, u, time, moved);
  else if (m.parts.core) { m.parts.core.rotation.y = time * 0.8; m.parts.core.position.y = 5.75 + Math.sin(time * 1.5) * 0.08; }
  if (m.parts.flag) m.parts.flag.rotation.y = Math.sin(time * 2.2) * 0.25;
  if (m.parts.banners) m.parts.banners.forEach((b, i) => { b.rotation.y = Math.sin(time * 2 + i) * 0.2; });
}

export function setGhost(m, ghost) {
  for (const mat of m.mats) {
    mat.transparent = ghost || mat.userData.wasTransparent;
    mat.opacity = ghost ? 0.25 : 1;
  }
}
