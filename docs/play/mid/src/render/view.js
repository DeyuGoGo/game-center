// 把模擬狀態畫到 3D：單位模型同步、事件轉特效、投射物、指示圈、血條與浮動文字。
import * as THREE from 'three';
import * as D from '../data.js';
import { S, heightAt, seeThrough } from './scene.js';
import { createModel, animateModel, flashModel } from './models.js';
import { Fx, COLORS } from './fx.js';
import { visibleTo, isHero, isStructure, skillDef, skillRange, skillId } from '../sim/combat.js';

const v3 = (gx, gy, h = 0) => new THREE.Vector3(gx * S, heightAt(gx, gy) * 0 + h, -gy * S);
const groundY = (gx, gy) => Math.min(0, heightAt(gx, gy));

function circleMesh(color, inner = 0.86, opacity = 0.9) {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 5;
  return m;
}

function projectileMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'arrow' || kind === 'fireArrow' || kind === 'snipe') {
    const len = kind === 'snipe' ? 1.1 : 0.6;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), new THREE.MeshBasicMaterial({ color: kind === 'snipe' ? '#ffe9a8' : '#c9b08a' }));
    shaft.rotation.z = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 4), new THREE.MeshBasicMaterial({ color: kind === 'arrow' ? '#d0d4da' : '#ffcc66' }));
    head.rotation.z = -Math.PI / 2;
    head.position.x = len / 2;
    g.add(shaft, head);
  } else if (kind === 'rock') {
    g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: '#7a7268', flatShading: true })));
  } else if (kind === 'kunai') {
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.28, 4), new THREE.MeshBasicMaterial({ color: '#e6ecf2' }));
    b.rotation.z = -Math.PI / 2;
    g.add(b);
  }
  return g;
}

const PROJECTILE_GLOW = {
  bolt: { color: COLORS.gold, size: 0.55, trail: COLORS.fire },
  orb: { color: COLORS.violet, size: 0.4, trail: COLORS.violet },
  thunderOrb: { color: COLORS.violetCore, size: 0.75, trail: COLORS.violet },
  fireArrow: { color: COLORS.fire, size: 0.5, trail: COLORS.fire },
  snipe: { color: COLORS.gold, size: 0.9, trail: COLORS.gold },
  kunai: { color: COLORS.blue, size: 0.15, trail: COLORS.white },
};

export class View {
  constructor(scene3d, overlay, playerTeam) {
    this.s = scene3d;
    this.scene = scene3d.scene;
    this.fx = new Fx(this.scene, scene3d.camera, scene3d.rig);
    this.overlay = overlay;
    this.ctx = overlay.getContext('2d');
    this.team = playerTeam;
    this.visuals = new Map();
    this.shots = new Map();
    this.texts = [];
    this.selectRing = circleMesh('#6dff8a');
    this.hoverRing = circleMesh('#ffffff', 0.9, 0.5);
    this.rangeRing = circleMesh('#ffe7a0', 0.985, 0.55);
    this.aoeRing = circleMesh('#ffd36a', 0.9, 0.85);
    this.line = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    this.line.rotation.x = -Math.PI / 2;
    this.chainLinks = new THREE.InstancedMesh(new THREE.TorusGeometry(0.05, 0.015, 4, 6), new THREE.MeshStandardMaterial({ color: '#b8bcc4', metalness: 0.8, roughness: 0.3 }), 80);
    this.chainLinks.count = 0;
    this.chainLinks.frustumCulled = false;
    this.hookHead = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 4, 10, Math.PI * 0.9), new THREE.MeshStandardMaterial({ color: '#e0e6ee', metalness: 0.9, roughness: 0.2 }));
    this.scene.add(this.selectRing, this.hoverRing, this.rangeRing, this.aoeRing, this.line, this.chainLinks);
    this.storms = [];
    this.marker = null;
    this.ambientAt = 0;
  }

  dispose() {
    for (const vis of this.visuals.values()) this.scene.remove(vis.model.root);
    for (const s of this.shots.values()) this.scene.remove(s.mesh);
  }

  visual(u) {
    let vis = this.visuals.get(u.id);
    if (!vis) {
      const model = createModel(u);
      this.scene.add(model.root);
      vis = { model, facing: u.facing, lastX: u.x, lastY: u.y, everSeen: false, ruined: false };
      model.root.visible = false;
      this.visuals.set(u.id, vis);
    }
    return vis;
  }

  pos(u, alpha) {
    return { x: u.px + (u.x - u.px) * alpha, y: u.py + (u.y - u.py) * alpha };
  }

  seen(g, u) { return u.team === this.team || visibleTo(g, this.team, u); }

  // ---- 每幀同步 ----
  sync(g, alpha, dt, ui) {
    const time = g.time + alpha * D.DT;
    const me = g.heroes[this.team], mp = this.pos(me, alpha);
    seeThrough.uSee.value.set(mp.x * S, -mp.y * S, 0, me.alive ? 1.7 : 0);
    this.handleEvents(g);
    const alive = new Set();
    for (const u of g.units) {
      alive.add(u.id);
      const vis = this.visual(u), m = vis.model;
      const p = this.pos(u, alpha);
      const show = isStructure(u) ? this.seen(g, u) || vis.everSeen : this.seen(g, u) && (u.alive || time - u.diedAt < 6);
      if (isStructure(u) && this.seen(g, u)) vis.everSeen = true;
      m.root.visible = Boolean(show) && u.hiddenUntil <= time;
      if (!m.root.visible) continue;
      const moved = Math.hypot(p.x - vis.lastX, p.y - vis.lastY) * S;
      vis.lastX = p.x;
      vis.lastY = p.y;
      let diff = u.facing - vis.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      vis.facing += diff * Math.min(1, dt * 14);
      let y = groundY(p.x, p.y) + (u.z ?? 0) * S;
      if (u.airUntil > time) {
        const k = (time - u.airStart) / Math.max(0.1, u.airUntil - u.airStart);
        y += Math.sin(Math.min(1, k) * Math.PI) * 1.4;
        m.root.rotation.z = k * Math.PI * 2;
      } else m.root.rotation.z = 0;
      m.root.position.set(p.x * S, y, -p.y * S);
      if (u.alive || m.rig !== 'building') m.root.rotation.y = Math.atan2(Math.cos(vis.facing), -Math.sin(vis.facing));
      if (isStructure(u) && !u.alive && !vis.ruined) this.ruin(vis, u);
      animateModel(m, u, time, moved, dt);
      this.unitEffects(g, u, vis, p, time, dt);
    }
    for (const [id, vis] of this.visuals) {
      if (alive.has(id)) continue;
      this.scene.remove(vis.model.root);
      this.visuals.delete(id);
    }
    this.syncProjectiles(g, alpha);
    this.syncMissiles(g);
    this.syncStorms(time, dt);
    this.indicators(g, alpha, ui);
    this.ambient(g, time);
    this.fx.update(dt);
  }

  ruin(vis, u) {
    vis.ruined = true;
    const m = vis.model;
    m.root.scale.y = 0.28;
    m.root.rotation.z = 0.12;
    const x = u.x * S, z = -u.y * S;
    this.fx.debris(x, 1.5, z, 40, undefined, 6);
    this.fx.smoke(x, 0.5, z, 30, 1.6, 1.6, COLORS.smoke, 3);
    this.fx.fire(x, 0.4, z, 2.2, 14);
    this.fx.shockwave(x, z, 4, COLORS.fire, 0.7);
    this.fx.light(x, 2, z, '#ffaa55', 80, 0.6, 12);
    this.fx.shake(0.9);
  }

  unitEffects(g, u, vis, p, time, dt) {
    const x = p.x * S, z = -p.y * S, top = vis.model.height;
    if (!u.alive) return;
    if (u.stunUntil > time && u.airUntil <= time) {
      for (let k = 0; k < 3; k++) {
        const a = time * 6 + (k * Math.PI * 2) / 3;
        if (Math.random() < 0.5) this.fx.add.spawn({ x: x + Math.cos(a) * 0.3, y: top + 0.25, z: z + Math.sin(a) * 0.3, life: 0.12, s0: 0.16, c0: COLORS.gold, a: 1 });
      }
    }
    if (u.burnUntil > time && Math.random() < dt * 30) this.fx.fire(x, 0.4 + Math.random() * top * 0.6, z, 0.8, 1);
    if (u.boundUntil > time && Math.random() < dt * 25) {
      const a = Math.random() * Math.PI * 2;
      this.fx.add.spawn({ x: x + Math.cos(a) * 0.5, y: 0.1 + Math.random() * 0.6, z: z + Math.sin(a) * 0.5, life: 0.15, s0: 0.2, c0: COLORS.violet, a: 1 });
    }
    if (u.slowUntil > time && Math.random() < dt * 6) this.fx.rise(x, 0.1, z, COLORS.blue, 1, 0.4, 0.6, 0.6, 0.1);
    if (u.mods.some(m => m.key === 'volley' && m.until > time) && Math.random() < dt * 40) this.fx.swirl(x, 0.2, z, COLORS.gold, 1, 0.55);
    if (u.mods.some(m => m.key === 'charge' && m.until > time) && Math.random() < dt * 14) this.fx.swirl(x, 0.2, z, COLORS.jade, 1, 0.6);
    if (isHero(u) && u.hp < u.maxHp * 0.5 && u.heroKey === 'huang' && u.skills[2].rank > 0 && Math.random() < dt * 10) this.fx.rise(x, 0.2, z, COLORS.red, 1, 0.4, 1.2, 0.5, 0.12);
    if (u.motion?.kind === 'charge') {
      for (let k = 0; k < 3; k++) this.fx.trail(x + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 1.2, z + (Math.random() - 0.5) * 0.6, COLORS.jade, 0.7, 0.5);
      this.fx.glow(x, 1, z, COLORS.jade, 2.2, 0.08);
      this.fx.dust(x, z, 0.4, 3);
    }
    if (u.motion?.kind === 'leap') { this.fx.trail(x, 0.8 + (u.z ?? 0) * S, z, COLORS.jade, 0.6, 0.4); this.fx.glow(x, 1 + (u.z ?? 0) * S, z, COLORS.jade, 1.6, 0.06); }
    if (u.channel?.kind === 'dingjun') {
      const t = g.byId.get(u.channel.targetId);
      if (t && Math.random() < 0.6) this.fx.glow(x + Math.cos(u.facing) * 0.5, 1.1, z - Math.sin(u.facing) * 0.5, COLORS.gold, 0.4 + (time - u.channel.start) * 0.6, 0.08);
    }
    if (u.channel?.kind === 'scroll' && Math.random() < dt * 40) this.fx.swirl(x, 0.1, z, COLORS.blue, 1, 0.7);
    if (u.kind === 'tower' && Math.random() < dt * 8) this.fx.fire(x, 3.05, z + 0.62, 0.45, 1);
    if (u.kind === 'fountain' && Math.random() < dt * 12) this.fx.rise(x, 0.5, z, u.team ? COLORS.red : COLORS.blue, 1, 0.9, 1.4, 1, 0.12);
    if (isHero(u) && u.moving && Math.random() < dt * 6) this.fx.norm.spawn({ x, y: 0.05, z, vy: 0.3, life: 0.6, s0: 0.25, s1: 0.6, c0: COLORS.dust, a: 0.35 });
  }

  // ---- 事件 → 特效 ----
  handleEvents(g) {
    const fx = this.fx;
    for (const e of g.events) {
      const u = e.id ? g.byId.get(e.id) : null;
      const seen = u ? this.seen(g, u) : true;
      const at = u ? new THREE.Vector3(u.x * S, 0, -u.y * S) : new THREE.Vector3((e.x ?? 0) * S, 0, -(e.y ?? 0) * S);
      const h = u ? this.visual(u).model.height : 1;
      switch (e.type) {
        case 'damage':
          if (!seen || !u) break;
          flashModel(this.visual(u).model, e.crit ? 0.9 : isHero(g.byId.get(e.srcId) ?? {}) ? 0.45 : 0.2);
          if (e.crit || (isHero(u) && e.amount >= 30) || (e.srcId && g.byId.get(e.srcId)?.team === this.team && isHero(g.byId.get(e.srcId)) && e.crit)) {
            this.text(u.x, u.y, h + 0.3, `${Math.round(e.amount)}${e.crit ? '!' : ''}`, e.crit ? '#ff4a3a' : e.kind === 'magic' ? '#c9b4ff' : '#ffffff', e.crit ? 26 : 16);
          }
          break;
        case 'meleeHit': {
          if (!seen) break;
          const src = g.byId.get(e.srcId);
          const big = src && isHero(src);
          fx.sparks(at.x, h * 0.55, at.z, e.crit ? COLORS.red : COLORS.spark, big ? 14 : 6, big ? 4 : 2.5, 0.35, big ? 0.14 : 0.09);
          if (big) {
            const color = e.tag === 'execute' ? COLORS.red : src.heroKey === 'guan' ? COLORS.jade : src.heroKey === 'hanzo' ? COLORS.white : COLORS.gold;
            const cx = at.x - Math.cos(e.angle) * 0.5, cz = at.z + Math.sin(e.angle) * 0.5;
            fx.slash(cx, h * 0.55, cz, e.angle, color, e.crit || e.tag ? 1.2 : 0.85, 0.22, (Math.random() - 0.5) * 1.2);
            if (e.crit || e.tag === 'execute') { fx.shake(0.18); fx.glow(at.x, h * 0.6, at.z, color, 1.6, 0.18); }
          }
          break;
        }
        case 'impact':
          if (!seen && !(e.targetId && this.seen(g, g.byId.get(e.targetId) ?? {}))) break;
          this.impact(e, at);
          break;
        case 'death':
          if (!seen || !u) break;
          if (isHero(u)) {
            fx.smoke(at.x, 0.3, at.z, 16, 0.8, 1, COLORS.smoke, 1.6);
            fx.rise(at.x, 0.4, at.z, COLORS.white, 30, 0.5, 3, 1.4, 0.16);
            fx.shockwave(at.x, at.z, 2, COLORS.white, 0.6);
            fx.shake(0.4);
          } else if (!isStructure(u)) {
            fx.smoke(at.x, 0.2, at.z, 5, 0.5, 0.6, COLORS.dust, 0.9);
            fx.sparks(at.x, 0.5, at.z, COLORS.blood, 6, 2, 0.4, 0.09);
          }
          break;
        case 'levelup':
          if (!seen) break;
          fx.pillar(at.x, at.z, COLORS.gold, 5, 0.6, 1.1);
          fx.rise(at.x, 0.1, at.z, COLORS.gold, 40, 0.7, 3.5, 1.2, 0.16);
          fx.shockwave(at.x, at.z, 1.8, COLORS.gold, 0.6);
          fx.light(at.x, 1.5, at.z, '#ffd36a', 30, 0.6, 6);
          if (u.team === this.team) this.text(u.x, u.y, h + 0.6, '升級！', '#ffe17a', 24);
          break;
        case 'gold':
          if (e.team === this.team && u && this.seen(g, u)) {
            this.text(u.x, u.y, h + 0.4, `+${e.amount}`, '#ffd23a', 18, true);
            fx.rise(at.x, h * 0.6, at.z, COLORS.gold, 6, 0.2, 1.5, 0.5, 0.1);
          }
          break;
        case 'deny':
          if (u && this.seen(g, u)) this.text(u.x, u.y, h + 0.4, '!', '#dfe6ee', 26);
          break;
        case 'heal':
          if (seen) { fx.rise(at.x, 0.2, at.z, COLORS.heal, 24, 0.5, 2, 1, 0.14); this.text(u.x, u.y, h + 0.3, `+${Math.round(e.amount)}`, '#7dff8a', 16); }
          break;
        case 'mana':
          if (seen) fx.rise(at.x, 0.2, at.z, COLORS.blue, 24, 0.5, 2, 1, 0.14);
          break;
        case 'respawn':
          fx.pillar(at.x, at.z, u.team ? COLORS.red : COLORS.blue, 4, 0.7, 1);
          fx.rise(at.x, 0.1, at.z, COLORS.white, 30, 0.6, 3, 1, 0.14);
          break;
        case 'teleportStart':
          fx.shockwave(at.x, at.z, 1.4, COLORS.blue, 3);
          break;
        case 'teleport':
          fx.pillar(at.x, at.z, COLORS.blue, 5, 0.7, 0.8);
          fx.shockwave(at.x, at.z, 2, COLORS.blue, 0.6);
          break;
        case 'cast':
          if (seen) this.castFx(g, u, e, at, h);
          break;
        default:
          if (seen || e.x !== undefined) this.skillFx(g, e, u, at, h);
      }
    }
    g.events.length = 0;
  }

  castFx(g, u, e, at, h) {
    const fx = this.fx;
    const color = { hanzo: COLORS.shadow, huang: COLORS.fire, guan: COLORS.jade, dosetsu: COLORS.violet }[u.heroKey];
    fx.swirl(at.x, 0.1, at.z, color, 18, 0.7);
    fx.glow(at.x, h * 0.7, at.z, color, 1.2, 0.25);
    if (e.skill === 'volley') { fx.shockwave(at.x, at.z, 1.6, COLORS.gold); fx.rise(at.x, 0, at.z, COLORS.gold, 30, 0.6, 3, 0.8); }
    if (e.skill === 'hook') this.hookOwner = u.id;
  }

  skillFx(g, e, u, at, h) {
    const fx = this.fx, x = (e.x ?? u?.x ?? 0) * S, z = -(e.y ?? u?.y ?? 0) * S;
    const seenPoint = e.x === undefined || visibleTo(g, this.team, { alive: true, team: -1, x: e.x, y: e.y, hiddenUntil: 0 }) || e.team === this.team;
    switch (e.type) {
      case 'slash': {
        if (!seenPoint) break;
        const color = e.color === 'jade' ? COLORS.jade : COLORS.shadow;
        const cx = x - Math.cos(e.angle) * 0.4, cz = z + Math.sin(e.angle) * 0.4;
        fx.slash(cx, 0.8, cz, e.angle, color, e.big ? 1.5 : 1.1, 0.25, (Math.random() - 0.5) * 1.6);
        fx.sparks(x, 0.8, z, color, e.big ? 26 : 12, 4.5, 0.4, 0.13);
        fx.glow(x, 0.8, z, color, e.big ? 2.2 : 1.2, 0.2);
        if (e.big) { fx.shockwave(x, z, 1.4, color, 0.4); fx.shake(0.3); fx.light(x, 1.2, z, '#5dffa0', 25, 0.25, 5); }
        else fx.shake(0.08);
        break;
      }
      case 'stitchStart':
      case 'stitchEnd':
        fx.smoke(x, 0.3, z, 14, 0.6, 0.8, new THREE.Color('#1a1024'), 0.8);
        fx.sparks(x, 0.8, z, COLORS.shadow, 16, 3, 0.4, 0.12);
        break;
      case 'hookHit':
        fx.sparks(x, 0.7, z, e.enemy ? COLORS.blood : COLORS.spark, 18, 4, 0.4, 0.12);
        fx.glow(x, 0.7, z, COLORS.white, 1, 0.15);
        if (e.enemy) fx.shake(0.25);
        break;
      case 'aim':
        break;
      case 'snipeHit':
        fx.glow(x, 0.9, z, COLORS.gold, 3, 0.3);
        fx.sparks(x, 0.9, z, COLORS.gold, 40, 7, 0.6, 0.16);
        fx.shockwave(x, z, 2.2, COLORS.gold, 0.5);
        fx.light(x, 1.5, z, '#ffcf6a', 60, 0.4, 8);
        fx.shake(0.6);
        break;
      case 'leapStart':
        fx.dust(x, z, 0.8, 14);
        break;
      case 'quake':
        if (!seenPoint) break;
        fx.shockwave(x, z, (e.radius * S) * 1.6, e.color === 'jade' ? COLORS.jade : COLORS.gold, 0.5);
        fx.shockwave(x, z, (e.radius * S) * 1.1, COLORS.white, 0.3);
        fx.dust(x, z, e.radius * S, 26);
        fx.debris(x, 0.1, z, 14, new THREE.Color('#5a4a34'), 3);
        fx.scorch(x, z, e.radius * S * 0.8);
        fx.light(x, 1, z, '#7dffb0', 30, 0.3, 6);
        fx.shake(0.5);
        break;
      case 'chargeStart':
        fx.shockwave(x, z, 1.5, COLORS.jade, 0.4);
        fx.light(x, 1, z, '#5dffa0', 30, 0.4, 6);
        break;
      case 'chargeHit':
        fx.sparks(x, 0.8, z, COLORS.jade, 20, 5, 0.4, 0.14);
        fx.glow(x, 0.8, z, COLORS.jade, 1.6, 0.2);
        fx.shake(0.2);
        break;
      case 'cleave':
        if (!seenPoint) break;
        fx.slash(x - Math.cos(e.angle) * 0.3, 0.7, z + Math.sin(e.angle) * 0.3, e.angle, e.crit ? COLORS.red : COLORS.jade, 1.6, 0.25, 0.2);
        break;
      case 'telegraph':
        if (seenPoint) fx.telegraph(x, z, e.radius * S, COLORS.violet, e.duration);
        break;
      case 'skyBolt':
        if (seenPoint) fx.skyBolt(x, z, e.radius * S, e.small);
        break;
      case 'lightning': {
        if (!seenPoint) break;
        const a = new THREE.Vector3(e.x1 * S, 1, -e.y1 * S), b = new THREE.Vector3(e.x2 * S, 0.8, -e.y2 * S);
        fx.lightning(a, b, COLORS.violet, 0.07, 0.3, false);
        fx.sparks(b.x, 0.8, b.z, COLORS.violet, 12, 3, 0.35, 0.12);
        fx.light(b.x, 1.2, b.z, '#b9a2ff', 20, 0.2, 5);
        break;
      }
      case 'storm':
        this.storms.push({ x, z, radius: e.radius * S, until: g.time + e.duration });
        fx.shockwave(x, z, e.radius * S, COLORS.violet, 0.8);
        break;
      case 'buff':
        break;
      default:
    }
  }

  impact(e, at) {
    const fx = this.fx;
    const t = e.targetId;
    const y = 0.8;
    switch (e.kind) {
      case 'arrow': fx.sparks(at.x, y, at.z, COLORS.spark, 4, 1.5, 0.25, 0.07); break;
      case 'bolt': fx.glow(at.x, y, at.z, COLORS.fire, 1.2, 0.2); fx.sparks(at.x, y, at.z, COLORS.fire, 14, 3, 0.4, 0.12); fx.smoke(at.x, 0.4, at.z, 3, 0.3, 0.5); break;
      case 'rock': fx.debris(at.x, 0.4, at.z, 10, undefined, 3); fx.dust(at.x, at.z, 0.6, 10); fx.shake(0.06); break;
      case 'orb': fx.glow(at.x, y, at.z, COLORS.violet, 0.9, 0.18); fx.sparks(at.x, y, at.z, COLORS.violet, 6, 2, 0.3, 0.08); break;
      case 'thunderOrb': fx.glow(at.x, y, at.z, COLORS.violetCore, 1.8, 0.2); fx.sparks(at.x, y, at.z, COLORS.violet, 18, 4, 0.4, 0.12); fx.light(at.x, 1.2, at.z, '#b9a2ff', 18, 0.2, 5); break;
      case 'fireArrow': fx.glow(at.x, y, at.z, COLORS.fire, 2, 0.25); fx.sparks(at.x, y, at.z, COLORS.fire, 24, 4, 0.5, 0.14); fx.fire(at.x, 0.4, at.z, 1.4, 8); fx.light(at.x, 1.2, at.z, '#ff9a3a', 30, 0.3, 6); fx.shake(0.12); break;
      case 'kunai': fx.sparks(at.x, y, at.z, COLORS.blue, 8, 2.5, 0.3, 0.09); break;
      default: if (!t) break;
    }
  }

  // ---- 投射物 ----
  syncProjectiles(g, alpha) {
    const live = new Set();
    for (const p of g.projectiles) {
      live.add(p.id);
      let s = this.shots.get(p.id);
      if (!s) {
        s = { mesh: projectileMesh(p.kind), last: { x: p.x, y: p.y } };
        this.scene.add(s.mesh);
        this.shots.set(p.id, s);
      }
      const total = Math.max(1, Math.hypot(p.tx - p.sx, p.ty - p.sy));
      const done = 1 - Math.min(1, Math.hypot(p.tx - p.x, p.ty - p.y) / total);
      const startH = p.height * S, endH = 0.8;
      let y = startH + (endH - startH) * done;
      if (p.kind === 'rock') y += Math.sin(done * Math.PI) * 2.4;
      else if (p.kind === 'arrow' || p.kind === 'fireArrow') y += Math.sin(done * Math.PI) * 0.4;
      const x = p.x * S, z = -p.y * S;
      s.mesh.position.set(x, y, z);
      s.mesh.rotation.set(0, Math.atan2(p.ty - p.y, p.tx - p.x), 0);
      const vis = visibleTo(g, this.team, { alive: true, team: -1, x: p.x, y: p.y, hiddenUntil: 0 }) || p.team === this.team;
      s.mesh.visible = vis;
      const glow = PROJECTILE_GLOW[p.kind];
      if (glow && vis) {
        this.fx.glow(x, y, z, glow.color, glow.size, 0.06);
        this.fx.trail(x, y, z, glow.trail, glow.size * 0.55, p.kind === 'snipe' ? 0.6 : 0.3);
        if (p.kind === 'fireArrow') this.fx.fire(x, y, z, 0.6, 1);
        if (p.kind === 'thunderOrb' && Math.random() < 0.5) this.fx.sparks(x, y, z, COLORS.violet, 1, 1.5, 0.2, 0.08);
      }
    }
    for (const [id, s] of this.shots) {
      if (live.has(id)) continue;
      this.scene.remove(s.mesh);
      this.shots.delete(id);
    }
  }

  syncMissiles(g) {
    let links = 0;
    const dummy = new THREE.Object3D();
    let hookShown = false;
    for (const m of g.missiles) {
      const x = m.x * S, z = -m.y * S;
      if (m.kind === 'kunai') {
        this.fx.glow(x, 0.8, z, COLORS.white, 0.25, 0.05);
        this.fx.trail(x, 0.8, z, COLORS.blue, 0.14, 0.18);
      }
      if (m.kind === 'hook') {
        const owner = g.byId.get(m.ownerId);
        if (!owner) continue;
        const a = new THREE.Vector3(owner.x * S, 0.8, -owner.y * S), b = new THREE.Vector3(x, 0.8, z);
        const n = Math.min(80 - links, Math.ceil(a.distanceTo(b) / 0.09));
        for (let i = 0; i < n; i++) {
          dummy.position.copy(a).lerp(b, i / n);
          dummy.rotation.set(i % 2 ? Math.PI / 2 : 0, Math.atan2(b.x - a.x, b.z - a.z), 0);
          dummy.updateMatrix();
          this.chainLinks.setMatrixAt(links++, dummy.matrix);
        }
        if (!this.hookHead.parent) this.scene.add(this.hookHead);
        this.hookHead.position.copy(b);
        this.hookHead.rotation.set(Math.PI / 2, 0, Math.atan2(-(b.z - a.z), b.x - a.x));
        hookShown = true;
        this.fx.trail(x, 0.8, z, COLORS.white, 0.12, 0.15);
      }
    }
    this.chainLinks.count = links;
    this.chainLinks.instanceMatrix.needsUpdate = true;
    if (!hookShown && this.hookHead.parent) this.scene.remove(this.hookHead);
  }

  syncStorms(time, dt) {
    this.storms = this.storms.filter(s => s.until > time);
    for (const s of this.storms) {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * s.radius;
        this.fx.norm.spawn({ x: s.x + Math.cos(a) * r, y: 3.4 + Math.random() * 0.6, z: s.z + Math.sin(a) * r, vx: -Math.sin(a) * 0.8, vz: Math.cos(a) * 0.8, life: 1.2, s0: 1.4, s1: 2.2, c0: new THREE.Color('#2a2238'), a: 0.55 });
      }
      if (Math.random() < dt * 6) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * s.radius;
        this.fx.glow(s.x + Math.cos(a) * r, 3.6, s.z + Math.sin(a) * r, COLORS.violet, 2.5, 0.12);
      }
    }
  }

  // ---- 指示圈 ----
  indicators(g, alpha, ui) {
    const me = g.heroes[this.team];
    const sel = ui.selected ? g.byId.get(ui.selected) : null;
    const place = (ring, u, r, color) => {
      const p = this.pos(u, alpha);
      ring.visible = true;
      ring.position.set(p.x * S, groundY(p.x, p.y) + 0.04, -p.y * S);
      ring.scale.setScalar(r);
      if (color) ring.material.color.set(color);
    };
    this.selectRing.visible = false;
    this.hoverRing.visible = false;
    this.rangeRing.visible = false;
    this.aoeRing.visible = false;
    this.line.visible = false;
    if (sel && sel.alive && this.seen(g, sel)) place(this.selectRing, sel, (sel.radius + 22) * S, sel.team === this.team ? '#6dff8a' : sel.team === D.NEUTRAL ? '#ffd36a' : '#ff5a4a');
    const hover = ui.hover ? g.byId.get(ui.hover) : null;
    if (hover && hover !== sel && hover.alive) place(this.hoverRing, hover, (hover.radius + 18) * S, hover.team === this.team ? '#a8ffb8' : '#ff9a8a');
    if (ui.targeting && me.alive) {
      const slot = ui.targeting.slot, def = skillDef(me, slot), range = skillRange(me, slot);
      if (def.target !== 'point' || ['strike', 'storm', 'leap'].includes(skillId(me, slot))) place(this.rangeRing, me, range * S, '#ffe7a0');
      if (ui.mouse && def.radius) {
        this.aoeRing.visible = true;
        this.aoeRing.position.set(ui.mouse.x * S, 0.05, -ui.mouse.y * S);
        this.aoeRing.scale.setScalar(def.radius * S);
      }
      if (ui.mouse && ['hook', 'kunai', 'charge'].includes(skillId(me, slot))) {
        const p = this.pos(me, alpha), ang = Math.atan2(ui.mouse.y - p.y, ui.mouse.x - p.x);
        const len = range * S, w = (def.width ?? 200) * S * (skillId(me, slot) === 'kunai' ? 3 : 1);
        this.line.visible = true;
        this.line.scale.set(len, w, 1);
        this.line.position.set(p.x * S + Math.cos(ang) * len / 2, 0.05, -p.y * S - Math.sin(ang) * len / 2);
        this.line.rotation.set(-Math.PI / 2, 0, ang);
      }
    } else if (ui.attackMove && me.alive) place(this.rangeRing, me, (me.range + me.radius) * S, '#ff8a7a');
    if (ui.marker && ui.marker.until > performance.now()) {
      const k = (ui.marker.until - performance.now()) / 500;
      this.hoverRing.visible = true;
      this.hoverRing.position.set(ui.marker.x * S, 0.05, -ui.marker.y * S);
      this.hoverRing.scale.setScalar(0.1 + k * 0.35);
      this.hoverRing.material.color.set(ui.marker.color);
    }
  }

  ambient(g, time) {
    if (time < this.ambientAt) return;
    this.ambientAt = time + 0.08;
    const night = this.s.night;
    const r = this.s.rig;
    for (let i = 0; i < (night > 0.5 ? 3 : 1); i++) {
      const gx = r.x + (Math.random() - 0.5) * 2600, gy = r.y + (Math.random() - 0.5) * 1800;
      if (heightAt(gx, gy) < 0.2) continue;
      this.fx.add.spawn({ x: gx * S, y: 0.6 + Math.random() * 1.2, z: -gy * S, vx: (Math.random() - 0.5) * 0.3, vy: 0.1, vz: (Math.random() - 0.5) * 0.3, life: 2.5, s0: 0.12, s1: 0.06, c0: night > 0.5 ? new THREE.Color('#c8ff6a').multiplyScalar(2) : new THREE.Color('#fff6c8'), a: night > 0.5 ? 1 : 0.35 });
    }
  }

  // ---- 2D 疊層：血條、名字、浮動文字 ----
  text(gx, gy, h, str, color, size = 16, rise = false) {
    this.texts.push({ gx, gy, h, str, color, size, born: performance.now(), life: rise ? 1100 : 900, rise });
  }

  drawOverlay(g, alpha) {
    const ctx = this.ctx, { width, height } = this.s.size;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.overlay.width !== Math.round(width * dpr)) { this.overlay.width = Math.round(width * dpr); this.overlay.height = Math.round(height * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const u of g.units) {
      if (!u.alive || u.kind === 'shop' || u.kind === 'fountain') continue;
      const vis = this.visuals.get(u.id);
      if (!vis?.model.root.visible) continue;
      const p = this.pos(u, alpha), top = vis.model.height + 0.25 + (u.z ?? 0) * S;
      const s = this.s.project(p.x, p.y, top);
      if (s.x < -60 || s.y < -40 || s.x > width + 60 || s.y > height + 40) continue;
      const hero = isHero(u), bld = isStructure(u);
      const w = hero ? 64 : bld ? 84 : 34, hgt = hero ? 7 : bld ? 7 : 4;
      const color = u.team === this.team ? '#43d96b' : u.team === D.NEUTRAL ? '#e8c34a' : '#ef4a3a';
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(s.x - w / 2 - 1, s.y - 1, w + 2, hgt + 2 + (hero ? 4 : 0));
      ctx.fillStyle = color;
      ctx.fillRect(s.x - w / 2, s.y, w * Math.max(0, u.hp / u.maxHp), hgt);
      if (hero) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        for (let k = 1; k < u.maxHp / 250; k++) ctx.fillRect(s.x - w / 2 + (w * k * 250) / u.maxHp, s.y, 1, hgt);
        ctx.fillStyle = '#4aa8ff';
        ctx.fillRect(s.x - w / 2, s.y + hgt + 1, w * (u.mana / Math.max(1, u.maxMana)), 3);
        ctx.font = 'bold 12px "PingFang TC","Microsoft JhengHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        const label = `${u.name}  ${u.level}`;
        ctx.strokeText(label, s.x, s.y - 5);
        ctx.fillStyle = D.TEAMS[u.team].color;
        ctx.fillText(label, s.x, s.y - 5);
      }
      if (u.channel?.kind === 'dingjun' || u.channel?.kind === 'scroll') {
        const k = Math.min(1, (g.time - (u.channel.start ?? u.channel.until - 3)) / (u.channel.until - (u.channel.start ?? u.channel.until - 3)));
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(s.x - 30, s.y + 16, 60, 5);
        ctx.fillStyle = '#ffd36a';
        ctx.fillRect(s.x - 30, s.y + 16, 60 * k, 5);
      }
    }
    const now = performance.now();
    this.texts = this.texts.filter(t => now - t.born < t.life);
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      const k = (now - t.born) / t.life;
      const s = this.s.project(t.gx, t.gy, t.h + k * (t.rise ? 0.9 : 0.6));
      const pop = k < 0.12 ? 1 + (0.12 - k) * 4 : 1;
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      ctx.font = `900 ${Math.round(t.size * pop)}px "PingFang TC","Microsoft JhengHei",sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20,10,0,0.9)';
      ctx.strokeText(t.str, s.x, s.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, s.x, s.y);
    }
    ctx.globalAlpha = 1;
  }
}

export { v3 };
