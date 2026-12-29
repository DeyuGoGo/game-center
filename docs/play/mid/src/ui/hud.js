// 下方主控台（小地圖、頭像、資訊、物品欄、指令卡）、頂列、訊息、提示框、面板。
import * as D from '../data.js';
import * as M from '../sim/map.js';
import { icon, portrait } from './icons.js';
import { canCast, isHero, isStructure, damageRange, armorOf, attackInterval, moveSpeed, nearShop, isNight, visibleTo } from '../sim/combat.js';

const $ = id => document.getElementById(id);
const fmt = n => (Math.round(n * 10) / 10).toString();
const unitIcon = u => (isHero(u) ? portrait(u.heroKey) : icon(u.kind));

function skillTooltip(h, slot, key, learning) {
  const s = h.skills[slot], def = D.SKILLS[s.id], rank = s.rank, show = Math.max(1, learning ? rank + 1 : rank);
  const max = def.ult ? 3 : 4;
  const meta = def.target === 'passive' ? '被動技能' : [
    `法力 ${D.lv(def.mana, show)}`, `冷卻 ${D.lv(def.cd, show)} 秒`, def.range ? `距離 ${D.lv(def.range, show)}` : '',
  ].filter(Boolean).join(' · ');
  const values = (def.stats ?? []).map(([label, field, kind]) => {
    const arr = Array.isArray(def[field]) ? def[field] : [def[field]];
    const f = v => (kind === 'pct' ? `${Math.round(v * 100)}%` : kind === 'pct100' ? `${v}%` : kind === 'sec' ? `${v} 秒` : v);
    return `<div class="lv">${label} ${arr.map((v, i) => (i + 1 === show ? `<em>${f(v)}</em>` : f(v))).join(' / ')}</div>`;
  }).join('');
  const need = def.ult ? D.ULT_LEVELS[rank] : D.basicSkillLevelReq(rank);
  const learnLine = learning ? `<div class="lv">${rank >= max ? '已達最高等級' : h.level < need ? `需要武將等級 ${need}` : `學習第 ${rank + 1} 級`}</div>` : '';
  return `<h4>${learning ? '學習 ' : ''}${def.name}（<u>${key}</u>）${rank ? ` — 第 ${rank} 級` : ''}</h4><div class="meta">${meta}</div><div>${def.desc}</div>${values}${learnLine}`;
}

function itemTooltip(key, hotkey, extra = '') {
  const it = D.ITEMS[key];
  return `<h4>${it.name}${hotkey ? `（<u>${hotkey}</u>）` : ''}</h4><div class="meta">${it.cost} 金</div><div>${it.desc}</div>${extra}`;
}

const COMMANDS = {
  move: { icon: 'move', key: 'M', title: '移動', desc: '移動到指定地點。右鍵點地面也能移動。' },
  stop: { icon: 'stop', key: 'S', title: '停止', desc: '停止目前的動作。' },
  hold: { icon: 'hold', key: 'H', title: '堅守', desc: '原地不動，只攻擊進入射程的敵人。' },
  attack: { icon: 'attack', key: 'A', title: '攻擊', desc: '攻擊目標，或攻擊移動到地點，沿途攻擊遇到的敵人。對生命低於一半的己方小兵可以反補。' },
  learn: { icon: 'learn', key: 'O', title: '學習技能', desc: '花費技能點提升技能。也可以按 Ctrl＋技能鍵。' },
  cancel: { icon: 'stop', key: 'Esc', title: '取消', desc: '返回指令。' },
};

export class Hud {
  constructor(actions) {
    this.actions = actions;
    this.cmd = $('cmd');
    this.inv = $('inventory');
    this.tooltip = $('tooltip');
    this.buttons = Array.from({ length: 12 }, (_, i) => this.makeButton(i));
    this.slots = Array.from({ length: D.INVENTORY_SIZE }, (_, i) => this.makeSlot(i));
    this.mini = $('minimap').getContext('2d');
    this.miniBase = this.paintMinimap();
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = this.fogCanvas.height = D.GRID;
    this.fogImg = this.fogCanvas.getContext('2d').createImageData(D.GRID, D.GRID);
    this.logLines = [];
    this.seenMessages = 0;
    this.lastRefresh = 0;
    this.card = [];
    this.bindMinimap();
    $('heroTab').onclick = () => actions.onHeroTab();
    $('menuBtn').onclick = () => actions.onMenu();
    $('helpBtn').onclick = () => actions.onHelp();
  }

  reset() {
    this.logLines = [];
    this.seenMessages = 0;
    $('log').replaceChildren();
  }

  makeButton(i) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.innerHTML = '<img alt=""><kbd></kbd><span class="cost"></span><span class="pips"></span><span class="plus"></span><div class="cd" hidden></div>';
    b.addEventListener('click', () => { const e = this.card[i]; if (e && !b.disabled) this.actions.onCommand(e); });
    b.addEventListener('mouseenter', () => this.showTip(b, () => this.card[i]?.tip));
    b.addEventListener('mouseleave', () => this.hideTip());
    this.cmd.append(b);
    return b;
  }

  makeSlot(i) {
    const s = document.createElement('button');
    s.className = 'slot';
    s.innerHTML = `<img alt=""><kbd>${i + 1}</kbd><span class="ch"></span>`;
    s.addEventListener('click', () => this.actions.onItem(i));
    s.addEventListener('mouseenter', () => this.showTip(s, () => this.slotTip?.[i]));
    s.addEventListener('mouseleave', () => this.hideTip());
    this.inv.append(s);
    return s;
  }

  showTip(el, getHtml) {
    this.tipFor = { el, getHtml };
    this.renderTip();
  }

  renderTip() {
    if (!this.tipFor) return;
    const html = this.tipFor.getHtml();
    if (!html) { this.tooltip.hidden = true; return; }
    this.tooltip.innerHTML = html;
    this.tooltip.hidden = false;
    const r = this.tipFor.el.getBoundingClientRect();
    const w = this.tooltip.offsetWidth, h = this.tooltip.offsetHeight;
    this.tooltip.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    this.tooltip.style.top = `${Math.max(48, r.top - h - 10)}px`;
  }

  hideTip() { this.tipFor = null; this.tooltip.hidden = true; }

  // ---- 指令卡內容 ----
  buildCard(g, ui) {
    const me = g.heroes[ui.team], sel = g.byId.get(ui.selected) ?? me;
    const card = Array(12).fill(null);
    if (sel.kind === 'shop' && sel.team === ui.team) {
      const near = nearShop(g, me);
      D.SHOP_LAYOUT.forEach((key, i) => {
        const it = D.ITEMS[key];
        card[i] = { type: 'buy', key, icon: key, hotkey: D.GRID_KEYS[i], cost: it.cost, gold: true, dim: !near || me.gold < it.cost, tip: itemTooltip(key, D.GRID_KEYS[i], near ? '' : '<div class="lv">走到商人旁邊才能購買</div>') };
      });
      return card;
    }
    if (sel !== me) return card;
    if (ui.learnMode) {
      card[7] = { type: 'cancel', ...COMMANDS.cancel, hotkey: 'Esc', tip: `<h4>${COMMANDS.cancel.title}</h4>` };
      me.skills.forEach((s, i) => {
        const def = D.SKILLS[s.id], max = def.ult ? 3 : 4;
        const need = def.ult ? D.ULT_LEVELS[s.rank] : D.basicSkillLevelReq(s.rank);
        const ok = me.skillPoints > 0 && s.rank < max && me.level >= need;
        card[8 + i] = { type: 'learn', slot: i, icon: s.id, hotkey: 'QWER'[i], pips: [s.rank, max], learnable: ok, dim: !ok, plus: ok, tip: skillTooltip(me, i, 'QWER'[i], true) };
      });
      return card;
    }
    ['move', 'stop', 'hold', 'attack'].forEach((id, i) => {
      card[i] = { type: id, ...COMMANDS[id], hotkey: COMMANDS[id].key, active: (id === 'attack' && ui.attackMove) || (id === 'move' && ui.moveMode), tip: `<h4>${COMMANDS[id].title}（<u>${COMMANDS[id].key}</u>）</h4><div>${COMMANDS[id].desc}</div>` };
    });
    card[7] = { type: 'learn-mode', ...COMMANDS.learn, hotkey: 'O', learnable: me.skillPoints > 0, dim: me.skillPoints <= 0, plus: me.skillPoints > 0, tip: `<h4>學習技能（<u>O</u>）</h4><div>${COMMANDS.learn.desc}</div><div class="lv">剩餘技能點 <em>${me.skillPoints}</em></div>` };
    me.skills.forEach((s, i) => {
      const def = D.SKILLS[s.id], max = def.ult ? 3 : 4;
      const cd = Math.max(0, s.cdUntil - g.time), total = D.lv(def.cd ?? 1, Math.max(1, s.rank));
      card[8 + i] = {
        type: 'skill', slot: i, icon: s.id, hotkey: def.target === 'passive' ? '' : 'QWER'[i], pips: [s.rank, max],
        cost: def.target === 'passive' || !s.rank ? '' : D.lv(def.mana, s.rank), dim: s.rank === 0, passive: def.target === 'passive',
        nomana: s.rank > 0 && def.mana && me.mana < D.lv(def.mana, s.rank), active: ui.targeting?.slot === i,
        cd, cdFrac: cd > 0 ? cd / total : 0, plus: false, tip: skillTooltip(me, i, 'QWER'[i], false),
      };
    });
    return card;
  }

  paintCard() {
    this.card.forEach((e, i) => {
      const b = this.buttons[i];
      b.style.visibility = e ? 'visible' : 'hidden';
      if (!e) return;
      const img = b.querySelector('img');
      const src = icon(e.icon);
      if (img.dataset.src !== src) { img.src = src; img.dataset.src = src; }
      b.querySelector('kbd').textContent = e.hotkey ?? '';
      const cost = b.querySelector('.cost');
      cost.textContent = e.cost ?? '';
      cost.classList.toggle('gold', !!e.gold);
      const pips = b.querySelector('.pips');
      const pipKey = e.pips ? e.pips.join('/') : '';
      if (pips.dataset.k !== pipKey) {
        pips.dataset.k = pipKey;
        pips.innerHTML = e.pips ? Array.from({ length: e.pips[1] }, (_, k) => `<i class="${k < e.pips[0] ? 'on' : ''}"></i>`).join('') : '';
      }
      b.querySelector('.plus').textContent = e.plus ? '+' : '';
      b.classList.toggle('dim', !!e.dim);
      b.classList.toggle('nomana', !!e.nomana);
      b.classList.toggle('active', !!e.active);
      b.classList.toggle('learnable', !!e.learnable);
      b.disabled = !!e.passive || (e.type === 'learn' && !e.learnable) || (e.type === 'learn-mode' && !e.learnable);
      const cd = b.querySelector('.cd');
      cd.hidden = !(e.cd > 0);
      if (e.cd > 0) {
        cd.style.setProperty('--done', `${(1 - e.cdFrac) * 360}deg`);
        cd.textContent = Math.ceil(e.cd);
      }
    });
  }

  // ---- 每幀 ----
  update(g, ui, scene3d) {
    const now = performance.now();
    this.card = this.buildCard(g, ui);
    this.paintCard();
    this.drawMinimap(g, ui, scene3d);
    if (now - this.lastRefresh < 100) return;
    this.lastRefresh = now;
    this.refreshText(g, ui);
    this.renderTip();
  }

  refreshText(g, ui) {
    const me = g.heroes[ui.team], sel = g.byId.get(ui.selected) ?? me;
    const t = Math.floor(g.time);
    $('clock').textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    this.drawDial(g);
    $('gold').textContent = Math.floor(me.gold);
    $('kda').textContent = `擊殺 ${me.kills} · 陣亡 ${me.deaths} · 補刀 ${me.lastHits} · 反補 ${me.denies}`;
    const tabImg = $('tabImg'), src = portrait(me.heroKey);
    if (tabImg.dataset.src !== src) { tabImg.src = src; tabImg.dataset.src = src; }
    $('tabLv').textContent = me.level;
    $('tabHp').style.width = `${(100 * me.hp) / me.maxHp}%`;
    $('tabMp').style.width = `${(100 * me.mana) / me.maxMana}%`;
    $('tabPts').hidden = me.skillPoints <= 0;
    const rs = $('respawn');
    rs.hidden = me.alive;
    if (!me.alive) rs.textContent = `${Math.ceil(me.respawnAt - g.time)} 秒後復活`;
    this.paintPortrait(g, sel);
    this.paintInfo(g, sel, ui);
    this.paintInventory(g, me);
    this.pumpMessages(g);
  }

  paintPortrait(g, u) {
    const img = $('pImg'), src = unitIcon(u);
    if (img.dataset.src !== src) { img.src = src; img.dataset.src = src; }
    const inv = D.STRUCTURES[u.kind]?.invulnerable;
    $('pHp').textContent = inv ? '' : `${Math.ceil(u.hp)} / ${Math.round(u.maxHp)}`;
    $('pMp').textContent = u.maxMana ? `${Math.floor(u.mana)} / ${u.maxMana}` : '';
  }

  paintInfo(g, u, ui) {
    const el = $('info');
    if (!u.alive && !isHero(u)) { el.innerHTML = `<h3>${u.name}</h3><div class="sub">已被摧毀</div>`; return; }
    const [lo, hi] = damageRange(g, u);
    const bonus = isHero(u) ? Math.round(lo - u.dmgMin) : 0;
    const team = D.TEAMS[u.team].name;
    if (u.kind === 'shop') {
      el.innerHTML = `<h3>商人</h3><div class="sub">${team}</div><p class="sub">走到旁邊後，點右側物品或按對應按鍵購買。</p>`;
      return;
    }
    if (u.kind === 'fountain') {
      el.innerHTML = `<h3>泉</h3><div class="sub">${team} · 無敵</div><p class="sub">站在泉水旁會快速回復生命與法力，並攻擊靠近的敵將。</p>`;
      return;
    }
    let head = `<h3>${u.name}</h3><div class="sub">${team}${isHero(u) ? ` · ${D.HEROES[u.heroKey].title} · 等級 ${u.level}` : ''}${isStructure(u) && u.alive && g && this.invulnerable(g, u) ? ' · 無敵（先拆前面的建築）' : ''}</div>`;
    if (isHero(u)) {
      const need = D.LEVEL_XP[u.level] ?? D.LEVEL_XP.at(-1), prev = D.LEVEL_XP[u.level - 1];
      const pct = u.level >= D.MAX_LEVEL ? 100 : (100 * (u.xp - prev)) / (need - prev);
      head += `<div class="xp" title="經驗"><b style="width:${pct}%"></b></div>`;
    }
    const def = D.HEROES[u.heroKey];
    const rows = [
      ['攻擊', `${Math.round(lo)}–${Math.round(hi)}${bonus > 0 ? ` <span class="bonus">+${bonus}</span>` : ''}`],
      ['護甲', fmt(armorOf(g, u))],
      ['攻速', `${fmt(1 / attackInterval(g, u))} 次/秒`],
      ['移速', u.speed ? Math.round(moveSpeed(g, u)) : '—'],
    ];
    if (isHero(u)) {
      for (const [k, label] of [['str', '力量'], ['agi', '敏捷'], ['int', '智力']]) rows.push([label, `<span class="${def.primary === k ? 'primary' : ''}">${Math.floor(u[k])}</span>`]);
    }
    const buffs = [];
    if (u.stunUntil > g.time) buffs.push('<i class="bad">暈眩</i>');
    if (u.rootUntil > g.time) buffs.push('<i class="bad">定身</i>');
    if (u.slowUntil > g.time) buffs.push('<i class="bad">減速</i>');
    if (u.burnUntil > g.time) buffs.push('<i class="bad">燃燒</i>');
    for (const m of u.mods) if (m.until > g.time) buffs.push(`<i>${{ volley: '連珠箭', charge: '破陣' }[m.key] ?? m.key}</i>`);
    el.innerHTML = `${head}<div class="stats">${rows.map(([k, v]) => `<div><span>${k}</span> <b>${v}</b></div>`).join('')}</div><div class="buffs">${buffs.join('')}</div>`;
  }

  invulnerable(g, u) {
    if (u.kind === 'tower' && u.tier === 1) return g.towers[u.team][0].alive;
    if (u.kind === 'base') return g.towers[u.team][1].alive;
    return false;
  }

  paintInventory(g, me) {
    this.slotTip = me.items.map((it, i) => (it ? itemTooltip(it.key, String(i + 1), D.ITEMS[it.key].consumable ? '<div class="lv">點擊或按數字鍵使用</div>' : '') : null));
    me.items.forEach((it, i) => {
      const s = this.slots[i], img = s.querySelector('img');
      const src = it ? icon(it.key) : '';
      if (img.dataset.src !== src) { img.src = src; img.dataset.src = src; img.style.visibility = it ? 'visible' : 'hidden'; }
      s.querySelector('.ch').textContent = it && D.ITEMS[it.key].consumable ? it.charges : '';
    });
  }

  pumpMessages(g) {
    while (this.seenMessages < g.messages.length) {
      const m = g.messages[this.seenMessages++];
      this.logLines.push({ ...m, shown: performance.now() });
      const big = /第一滴血|擊殺了|陷落了|被摧毀/.test(m.text);
      if (big) this.announce(m.text, m.color);
      this.actions.onMessage?.(m);
    }
    const now = performance.now();
    this.logLines = this.logLines.filter(l => now - l.shown < 9000).slice(-6);
    $('log').innerHTML = this.logLines.map(l => `<div style="color:${l.color};opacity:${now - l.shown > 7500 ? 0.3 : 1}">${l.text}</div>`).join('');
  }

  announce(text, color = '#f3d98a', ms = 2200) {
    const el = $('announce');
    el.textContent = text;
    el.style.color = color;
    el.classList.add('show');
    clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  drawDial(g) {
    const ctx = $('dial').getContext('2d'), phase = (g.time % D.DAY_LENGTH) / D.DAY_LENGTH;
    ctx.clearRect(0, 0, 40, 40);
    ctx.fillStyle = '#0a0806';
    ctx.beginPath(); ctx.arc(20, 20, 18, 0, Math.PI * 2); ctx.fill();
    const night = isNight(g);
    const a = Math.PI + (night ? phase - 0.5 : phase) * 2 * Math.PI;
    ctx.fillStyle = night ? '#2a3a6a' : '#3a6a9a';
    ctx.beginPath(); ctx.arc(20, 20, 16, Math.PI, 0); ctx.fill();
    ctx.fillStyle = night ? '#dfe6ff' : '#ffd84a';
    ctx.beginPath(); ctx.arc(20 + Math.cos(a) * 11, 22 + Math.sin(a) * 11, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a7046';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(20, 20, 18, 0, Math.PI * 2); ctx.stroke();
  }

  // ---- 小地圖 ----
  paintMinimap() {
    const N = 200, c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const gx = -D.MAP_HALF + ((px + 0.5) / N) * D.MAP_HALF * 2, gy = D.MAP_HALF - ((py + 0.5) / N) * D.MAP_HALF * 2;
      let col = [28, 52, 26];
      if (M.isWater(gx, gy)) col = [40, 96, 120];
      else if (M.distToPlaza(gx, gy) < 0) col = [120, 116, 104];
      else if (M.distToLane(gx, gy) < M.LANE_HALF || M.distToPaths(gx, gy) < M.PATH_HALF) col = [128, 100, 64];
      else if (M.isWalkablePoint(gx, gy)) col = [74, 110, 48];
      const i = (py * N + px) * 4;
      img.data.set([...col, 255], i);
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  bindMinimap() {
    const el = $('minimap');
    const toWorld = e => {
      const r = el.getBoundingClientRect();
      return { x: -D.MAP_HALF + ((e.clientX - r.left) / r.width) * D.MAP_HALF * 2, y: D.MAP_HALF - ((e.clientY - r.top) / r.height) * D.MAP_HALF * 2 };
    };
    let drag = false;
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (e.button === 0) drag = true;
      this.actions.onMinimap(toWorld(e), e.button);
    });
    el.addEventListener('pointermove', e => { if (drag) this.actions.onMinimap(toWorld(e), 0); });
    window.addEventListener('pointerup', () => { drag = false; });
  }

  drawMinimap(g, ui, scene3d) {
    const ctx = this.mini, N = 200;
    const toPx = (x, y) => [((x + D.MAP_HALF) / (D.MAP_HALF * 2)) * N, ((D.MAP_HALF - y) / (D.MAP_HALF * 2)) * N];
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.miniBase, 0, 0);
    const vis = g.visible[ui.team], exp = g.explored[ui.team], data = this.fogImg.data;
    for (let iy = 0; iy < D.GRID; iy++) for (let ix = 0; ix < D.GRID; ix++) {
      const i = iy * D.GRID + ix, o = ((D.GRID - 1 - iy) * D.GRID + ix) * 4;
      data[o] = data[o + 1] = data[o + 2] = 0;
      data[o + 3] = vis[i] ? 0 : exp[i] ? 120 : 215;
    }
    this.fogCanvas.getContext('2d').putImageData(this.fogImg, 0, 0);
    ctx.drawImage(this.fogCanvas, 0, 0, N, N);
    for (const u of g.units) {
      if (!u.alive || u.kind === 'shop') continue;
      if (u.team !== ui.team && !visibleTo(g, ui.team, u)) continue;
      const [x, y] = toPx(u.x, u.y);
      const color = u.team === ui.team ? (isHero(u) ? '#7dff9a' : '#3ab8ff') : u.team === D.NEUTRAL ? '#f0c75e' : '#ff4a3a';
      if (isStructure(u)) {
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 4, y - 4, 8, 8);
        ctx.fillStyle = color;
        ctx.fillRect(x - 3, y - 3, 6, 6);
      } else if (isHero(u)) {
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }
    const corners = scene3d.viewCorners();
    if (corners.every(Boolean)) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      corners.forEach((p, i) => { const [x, y] = toPx(p.x, p.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.closePath();
      ctx.stroke();
    }
    if (ui.ping && performance.now() < ui.ping.until) {
      const [x, y] = toPx(ui.ping.x, ui.ping.y), k = (ui.ping.until - performance.now()) / 1500;
      ctx.strokeStyle = '#ffd36a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 4 + (1 - k) * 14, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // ---- 面板 ----
  showPanel(html, handlers = {}) {
    const veil = $('veil'), panel = $('panel');
    panel.innerHTML = html;
    veil.hidden = false;
    for (const [id, fn] of Object.entries(handlers)) {
      const el = panel.querySelector(`[data-act="${id}"]`);
      if (el) el.onclick = fn;
    }
  }

  hidePanel() { $('veil').hidden = true; }
  get panelOpen() { return !$('veil').hidden; }
}
