// 進入點：大廳、遊戲迴圈、滑鼠鍵盤操作、鏡頭、音效。
import * as D from './data.js';
import { createGame, tick } from './sim/game.js';
import {
  issueOrder, learnSkill, buyItem, useItem, canCast, validCastTarget, skillDef, visibleTo, isHero, isStructure, canAttack,
} from './sim/combat.js';
import { createScene, S } from './render/scene.js';
import { View } from './render/view.js';
import { Hud } from './ui/hud.js';
import { icon, portrait, cursors } from './ui/icons.js';
import { initAudio, play, resumeAudio } from './audio.js';

const $ = id => document.getElementById(id);
const TEAM = 0;
const CURSOR = cursors();
const pick = { hero: 'guan', enemy: 'random', difficulty: 'normal' };

let scene3d = null, view = null, hud = null, g = null;
let paused = false, acc = 0, last = 0, speed = 1;
const ui = { team: TEAM, selected: null, hover: null, targeting: null, attackMove: false, moveMode: false, learnMode: false, mouse: null, screen: { x: 0, y: 0 }, inside: false, marker: null, ping: null };
const keysDown = new Set();

// ---- 大廳 ----
function buildLobby() {
  const roster = $('roster');
  for (const [key, def] of Object.entries(D.HEROES)) {
    const card = document.createElement('button');
    card.className = 'card';
    card.innerHTML = `<img src="${portrait(key)}" alt=""><small>${def.title}</small><b>${def.name}</b><div class="skills">${def.skills.map(s => `<img src="${icon(s)}" alt="${D.SKILLS[s].name}" title="${D.SKILLS[s].name}">`).join('')}</div>`;
    card.onclick = () => { pick.hero = key; renderLobby(); };
    card.dataset.key = key;
    roster.append(card);
  }
  const diff = $('difficulty');
  for (const [key, d] of Object.entries(D.DIFFICULTY)) {
    const b = document.createElement('button');
    b.textContent = d.name;
    b.dataset.key = key;
    b.onclick = () => { pick.difficulty = key; renderLobby(); };
    diff.append(b);
  }
  $('enemyPick').onchange = e => { pick.enemy = e.target.value; };
  $('startBtn').onclick = startGame;
  renderLobby();
}

function renderLobby() {
  for (const c of $('roster').children) c.setAttribute('aria-pressed', c.dataset.key === pick.hero);
  for (const b of $('difficulty').children) b.setAttribute('aria-pressed', b.dataset.key === pick.difficulty);
  const def = D.HEROES[pick.hero];
  $('heroDetail').innerHTML = `<h3>${def.name}</h3><p>${def.blurb}</p><ul>${def.skills.map((s, i) => `<li><img src="${icon(s)}" alt=""><span><b>${'QWER'[i]}　${D.SKILLS[s].name}${D.SKILLS[s].ult ? '（大招）' : D.SKILLS[s].target === 'passive' ? '（被動）' : ''}</b>${D.SKILLS[s].desc}</span></li>`).join('')}</ul>`;
  const sel = $('enemyPick'), old = pick.enemy;
  sel.replaceChildren(new Option('隨機', 'random'), ...Object.entries(D.HEROES).filter(([k]) => k !== pick.hero).map(([k, d]) => new Option(d.name, k)));
  sel.value = old !== pick.hero && [...sel.options].some(o => o.value === old) ? old : 'random';
  pick.enemy = sel.value;
}

async function startGame() {
  initAudio();
  resumeAudio();
  $('loading').hidden = false;
  await new Promise(r => setTimeout(r, 30));
  const others = Object.keys(D.HEROES).filter(k => k !== pick.hero);
  const enemy = pick.enemy === 'random' ? others[Math.floor(Math.random() * others.length)] : pick.enemy;
  $('lobby').hidden = true;
  $('game').hidden = false;
  if (!scene3d) {
    scene3d = createScene($('world'));
    hud = new Hud(hudActions);
    bindInput();
  }
  view?.dispose();
  g = createGame({ heroes: [pick.hero, enemy], bots: [false, true], difficulty: pick.difficulty, seed: (Math.random() * 1e9) | 0 });
  view = new View(scene3d, $('overlay'), TEAM);
  hud.reset();
  hud.hidePanel();
  Object.assign(ui, { selected: g.heroes[TEAM].id, targeting: null, attackMove: false, moveMode: false, learnMode: false });
  paused = false;
  acc = 0;
  scene3d.rig.x = g.heroes[TEAM].x + 300;
  scene3d.rig.y = g.heroes[TEAM].y - 150;
  scene3d.resize();
  view.fx.setScale(scene3d.size.height, scene3d.camera.fov);
  $('loading').hidden = true;
  hud.announce(`${D.HEROES[pick.hero].name} vs ${D.HEROES[enemy].name}`, '#f3d98a', 2600);
  play('horn', 0.8);
}

// ---- 指令 ----
const me = () => g.heroes[TEAM];

function clearModes() {
  ui.targeting = null;
  ui.attackMove = false;
  ui.moveMode = false;
}

function error(text) {
  play('error', 0.6);
  hud.announce(text, '#ff9a8a', 1100);
}

function trySkill(slot) {
  const h = me(), def = skillDef(h, slot);
  if (def.target === 'passive') return;
  if (h.skills[slot].rank === 0) return error('尚未學習這個技能');
  if (h.skills[slot].cdUntil > g.time) return error('技能冷卻中');
  if (h.mana < D.lv(def.mana, h.skills[slot].rank)) return error('法力不足');
  if (!canCast(g, h, slot)) return error('現在無法施法');
  if (def.target === 'self') { issueOrder(g, h, { type: 'cast', slot }); return; }
  clearModes();
  ui.targeting = { slot };
}

function tryLearn(slot) {
  if (learnSkill(g, me(), slot)) {
    play('click', 0.7);
    if (me().skillPoints <= 0) ui.learnMode = false;
  } else error('目前無法學習');
}

function tryBuy(key) {
  const r = buyItem(g, me(), key);
  if (r.ok) play('buy', 0.8); else error(r.reason);
}

function tryUse(slot) {
  if (!me().items[slot]) return;
  if (!useItem(g, me(), slot)) error('現在無法使用');
}

const hudActions = {
  onCommand(e) {
    if (e.type === 'skill') trySkill(e.slot);
    else if (e.type === 'learn') tryLearn(e.slot);
    else if (e.type === 'learn-mode') ui.learnMode = true;
    else if (e.type === 'cancel') ui.learnMode = false;
    else if (e.type === 'buy') tryBuy(e.key);
    else if (e.type === 'move') { clearModes(); ui.moveMode = true; }
    else if (e.type === 'attack') { clearModes(); ui.attackMove = true; }
    else if (e.type === 'stop') issueOrder(g, me(), { type: 'stop' });
    else if (e.type === 'hold') issueOrder(g, me(), { type: 'hold' });
  },
  onItem: tryUse,
  onHeroTab() { ui.selected = me().id; centerOnHero(); },
  onMenu: openMenu,
  onHelp: openHelp,
  onMinimap(p, button) {
    if (button === 2) { issueOrder(g, me(), { type: 'move', x: p.x, y: p.y }); ui.ping = { ...p, until: performance.now() + 1500 }; return; }
    scene3d.rig.x = p.x;
    scene3d.rig.y = p.y - 150;
  },
};

function centerOnHero() {
  const h = me();
  scene3d.rig.x = h.x;
  scene3d.rig.y = h.y - 150;
}

// ---- 滑鼠點選 ----
function pickUnit(mx, my) {
  const r = $('overlay').getBoundingClientRect(), x = mx - r.left, y = my - r.top;
  let best = null, bestD = Infinity;
  for (const u of g.units) {
    if (!u.alive || u.hiddenUntil > g.time) continue;
    if (u.team !== TEAM && !visibleTo(g, TEAM, u)) continue;
    const vis = view.visuals.get(u.id);
    if (!vis?.model.root.visible) continue;
    const foot = scene3d.project(u.x, u.y, 0), head = scene3d.project(u.x, u.y, vis.model.height);
    const side = scene3d.project(u.x + u.radius, u.y, 0);
    const half = Math.max(14, Math.abs(side.x - foot.x) * 1.15);
    if (x < foot.x - half || x > foot.x + half || y < head.y - 6 || y > foot.y + 10) continue;
    const d = Math.hypot(x - foot.x, y - (foot.y + head.y) / 2) + (isHero(u) ? -12 : 0);
    if (d < bestD) { bestD = d; best = u; }
  }
  return best;
}

function onPointerDown(e) {
  if (!g || paused || g.winner !== null) return;
  resumeAudio();
  const ground = scene3d.screenToGround(e.clientX, e.clientY);
  const unit = pickUnit(e.clientX, e.clientY);
  const h = me();
  if (e.button === 2) {
    if (ui.targeting || ui.attackMove || ui.moveMode) { clearModes(); return; }
    if (unit && unit.team !== TEAM && canAttack(g, h, unit)) {
      issueOrder(g, h, { type: 'attack', targetId: unit.id });
      ui.marker = { x: unit.x, y: unit.y, color: '#ff5a4a', until: performance.now() + 500 };
    } else if (ground) {
      issueOrder(g, h, { type: 'move', x: ground.x, y: ground.y });
      ui.marker = { ...ground, color: '#6dff8a', until: performance.now() + 500 };
    }
    return;
  }
  if (e.button !== 0) return;
  if (ui.targeting) return castAt(ui.targeting.slot, unit, ground);
  if (ui.attackMove) {
    if (unit && canAttack(g, h, unit, true)) issueOrder(g, h, { type: 'attack', targetId: unit.id });
    else if (unit && unit.team === TEAM && !isStructure(unit)) error('只能反補生命低於一半的小兵');
    else if (ground) { issueOrder(g, h, { type: 'attackMove', x: ground.x, y: ground.y }); ui.marker = { ...ground, color: '#ff5a4a', until: performance.now() + 500 }; }
    clearModes();
    return;
  }
  if (ui.moveMode) {
    if (ground) issueOrder(g, h, { type: 'move', x: ground.x, y: ground.y });
    clearModes();
    return;
  }
  if (unit) {
    ui.selected = unit.id;
    ui.learnMode = false;
    play('click', 0.4);
  }
}

function castAt(slot, unit, ground) {
  const h = me(), def = skillDef(h, slot);
  if (def.target === 'unit' || def.target === 'enemyHero') {
    if (!unit || !validCastTarget(g, h, slot, unit)) return error(def.target === 'enemyHero' ? '必須指定敵方武將' : '目標無效');
    issueOrder(g, h, { type: 'cast', slot, targetId: unit.id });
  } else if (ground) {
    issueOrder(g, h, { type: 'cast', slot, x: ground.x, y: ground.y });
  }
  clearModes();
}

function onKey(e) {
  if (!g || $('help').open) return;
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  const idle = !ui.targeting && !ui.attackMove && !ui.moveMode && !ui.learnMode && ui.selected === me().id;
  if (k === 'F10' || (k === 'Escape' && idle && !hud.panelOpen)) { e.preventDefault(); return paused ? resume() : openMenu(); }
  if (k === 'F1') { e.preventDefault(); return openHelp(); }
  if (paused || g.winner !== null) return;
  if (e.key.startsWith('Arrow')) { keysDown.add(e.key); e.preventDefault(); return; }
  if (k === 'Escape') { clearModes(); ui.learnMode = false; ui.selected = me().id; return; }
  if (k === ' ') { e.preventDefault(); ui.selected = me().id; return centerOnHero(); }
  const slotNum = Number(e.key);
  if (slotNum >= 1 && slotNum <= 6) return tryUse(slotNum - 1);
  const sel = g.byId.get(ui.selected);
  if (sel?.kind === 'shop' && sel.team === TEAM) {
    const i = D.GRID_KEYS.indexOf(k);
    if (i >= 0) return tryBuy(D.SHOP_LAYOUT[i]);
  }
  if (k === 'B') { ui.selected = g.shops[TEAM].id; return; }
  const skill = 'QWER'.indexOf(k);
  if (skill >= 0 && (e.ctrlKey || e.metaKey || ui.learnMode)) { e.preventDefault(); return tryLearn(skill); }
  if (sel && sel.id !== me().id && sel.kind !== 'shop') ui.selected = me().id;
  if (skill >= 0) return trySkill(skill);
  if (k === 'O') { ui.learnMode = me().skillPoints > 0; return; }
  if (k === 'A') { clearModes(); ui.attackMove = true; return; }
  if (k === 'M') { clearModes(); ui.moveMode = true; return; }
  if (k === 'S') return issueOrder(g, me(), { type: 'stop' });
  if (k === 'H') return issueOrder(g, me(), { type: 'hold' });
}

function bindInput() {
  const el = $('overlay');
  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointermove', e => {
    ui.screen = { x: e.clientX, y: e.clientY };
    ui.inside = true;
  });
  el.addEventListener('pointerleave', () => { ui.inside = false; });
  el.addEventListener('wheel', e => {
    e.preventDefault();
    scene3d.rig.dist = Math.max(13, Math.min(30, scene3d.rig.dist + Math.sign(e.deltaY) * 1.2));
  }, { passive: false });
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', e => keysDown.delete(e.key));
  window.addEventListener('resize', () => { scene3d.resize(); view?.fx.setScale(scene3d.size.height, scene3d.camera.fov); });
  window.addEventListener('blur', () => keysDown.clear());
}

function panCamera(dt) {
  const speed = 2600 * (scene3d.rig.dist / 17) * dt, r = scene3d.rig;
  const edge = 10, { x, y } = ui.screen, w = window.innerWidth, h = window.innerHeight;
  let dx = 0, dy = 0;
  if (ui.inside) {
    if (x < edge) dx -= 1;
    if (x > w - edge) dx += 1;
    if (y < edge) dy += 1;
    if (y > h - edge) dy -= 1;
  }
  if (keysDown.has('ArrowLeft')) dx -= 1;
  if (keysDown.has('ArrowRight')) dx += 1;
  if (keysDown.has('ArrowUp')) dy += 1;
  if (keysDown.has('ArrowDown')) dy -= 1;
  r.x += dx * speed;
  r.y += dy * speed;
}

function updateCursor() {
  const el = $('overlay');
  if (ui.targeting) { el.style.cursor = CURSOR.target; return; }
  if (ui.attackMove) { el.style.cursor = CURSOR.attack; return; }
  const hover = ui.hover ? g.byId.get(ui.hover) : null;
  el.style.cursor = hover && hover.team !== TEAM && !D.STRUCTURES[hover.kind]?.invulnerable ? CURSOR.enemy : CURSOR.normal;
}

// ---- 選單 ----
function openMenu() {
  if (!g || g.winner !== null) return;
  paused = true;
  hud.showPanel(`<h2>暫停</h2><div class="actions"><button class="big" data-act="resume">繼續</button><button data-act="help">操作說明</button><button data-act="surrender">投降</button><button data-act="lobby">返回選將</button></div>`, {
    resume, help: openHelp, surrender: () => { g.winner = 1; paused = false; showEnd(); }, lobby: toLobby,
  });
}

function resume() { paused = false; hud.hidePanel(); acc = 0; }
function openHelp() { $('help').showModal(); }
function toLobby() {
  paused = false;
  hud.hidePanel();
  $('game').hidden = true;
  $('lobby').hidden = false;
  g = null;
}

function showEnd() {
  const won = g.winner === TEAM, a = g.heroes[0], b = g.heroes[1];
  const t = Math.floor(g.time);
  play(won ? 'levelup' : 'death', 1);
  hud.showPanel(`<h2>${won ? '勝利' : '敗北'}</h2><div class="sub">戰鬥時間 ${Math.floor(t / 60)} 分 ${t % 60} 秒</div>
    <div class="stat-grid"><span></span><b>${a.name}</b><b>${b.name}</b>
    <span>等級</span><span>${a.level}</span><span>${b.level}</span>
    <span>擊殺／陣亡</span><span>${a.kills}／${a.deaths}</span><span>${b.kills}／${b.deaths}</span>
    <span>補刀／反補</span><span>${a.lastHits}／${a.denies}</span><span>${b.lastHits}／${b.denies}</span></div>
    <div class="actions"><button class="big" data-act="again">再戰一場</button><button data-act="lobby">返回選將</button></div>`, { again: startGame, lobby: toLobby });
}

// ---- 音效對應 ----
function sounds() {
  const cx = scene3d.rig.x, cy = scene3d.rig.y + 150;
  for (const e of g.events) {
    const u = e.id ? g.byId.get(e.id) : null;
    const x = e.x ?? u?.x ?? cx, y = e.y ?? u?.y ?? cy;
    const mine = u && u.team === TEAM && isHero(u);
    const vol = mine ? 1 : Math.max(0, 1 - (Math.hypot(x - cx, y - cy) - 900) / 1700);
    if (vol <= 0.02) continue;
    switch (e.type) {
      case 'attack': if (u?.projectile) play(u.heroKey === 'dosetsu' ? 'zap' : u.kind === 'tower' || u.kind === 'base' || u.kind === 'fountain' ? 'bolt' : 'bow', vol * (isHero(u) ? 0.8 : 0.35)); else if (isHero(u)) play('swoosh', vol * 0.6); break;
      case 'meleeHit': play(e.crit ? 'crit' : g.byId.get(e.srcId)?.kind === 'hero' ? 'heavy' : 'hit', vol * (e.crit ? 1 : 0.5)); break;
      case 'impact': play({ arrow: 'arrowHit', bolt: 'hit', rock: 'quake', fireArrow: 'fire', thunderOrb: 'zap', orb: 'arrowHit', kunai: 'arrowHit' }[e.kind] ?? 'hit', vol * 0.5); break;
      case 'cast': play('cast', vol * 0.6); if (e.skill === 'hook') play('chain', vol); if (e.skill === 'charge') play('horn', vol * 0.8); if (e.skill === 'volley') play('swoosh', vol); break;
      case 'skyBolt': play(e.small ? 'zap' : 'thunder', vol); break;
      case 'lightning': play('zap', vol * 0.8); break;
      case 'quake': play('quake', vol); break;
      case 'slash': play('crit', vol * 0.7); break;
      case 'hookHit': play('heavy', vol); break;
      case 'snipeHit': play('thunder', vol); play('crit', vol); break;
      case 'death': if (u && isHero(u)) play('death', vol); else if (u && isStructure(u)) play('collapse', 1); break;
      case 'levelup': if (mine) play('levelup', 0.9); break;
      case 'gold': if (e.team === TEAM) play('coin', 0.5); break;
      case 'teleport': play('teleport', vol); break;
      case 'storm': play('thunder', vol); break;
      default:
    }
  }
}

// ---- 主迴圈 ----
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (!g) return;
  if (!paused && g.winner === null) {
    acc += dt * speed;
    while (acc >= D.DT) {
      tick(g);
      acc -= D.DT;
    }
    if (g.winner !== null) showEnd();
  }
  panCamera(dt);
  if (ui.inside) {
    ui.mouse = scene3d.screenToGround(ui.screen.x, ui.screen.y);
    ui.hover = pickUnit(ui.screen.x, ui.screen.y)?.id ?? null;
  }
  const sel = g.byId.get(ui.selected);
  if (!sel || (!sel.alive && !isHero(sel) && !isStructure(sel))) ui.selected = me().id;
  if (ui.targeting && !canCast(g, me(), ui.targeting.slot)) ui.targeting = null;
  updateCursor();
  sounds();
  const alpha = paused ? 1 : acc / D.DT;
  scene3d.update(g, TEAM, paused ? 0 : dt);
  view.sync(g, Math.min(1, alpha), paused ? 0 : dt, ui);
  scene3d.render();
  view.drawOverlay(g, Math.min(1, alpha));
  hud.update(g, ui, scene3d);
}

buildLobby();
requestAnimationFrame(frame);

// 給開發測試用：在主控台可存取目前對局。
window.__game11 = {
  get g() { return g; }, get ui() { return ui; }, get scene() { return scene3d; },
  step(seconds) { for (let i = 0; i < seconds / D.DT && g.winner === null; i++) tick(g); g.events.length = 0; },
  order(o) { return issueOrder(g, me(), o); },
  learn: tryLearn, center: centerOnHero,
  set speed(v) { speed = v; },
};
