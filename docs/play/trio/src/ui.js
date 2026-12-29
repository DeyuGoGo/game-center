import { battleMusic, sound, stopMusic } from './audio.js';
import { crest } from './crest.js';
// 畫面：選角、單位卡片、戰報回放、三選一、結算。只負責顯示，不含戰鬥規則。
import { HEROES, SKILLS, STAGES, ENEMIES, TYPE_LABEL, RULES, QUALITIES, FACTIONS } from './data.js';
import { parseCard, previewCard, stacksOf, paramsOf, amountOf } from './run.js';
import { statRows, contributionOf } from './stats.js';
import { combatCue, drawField, setFieldStage, spriteUrl } from './field.js';

const $ = (id) => document.getElementById(id);
const heroDef = (id) => HEROES.find((h) => h.id === id);
const DELAY = { round: 520, hit: 400, heal: 400, status: 320, death: 480, end: 700 };

const FORMAT = { pct: (v) => `${Math.round(v * 100)}%`, int: (v) => String(v) };
const qualityName = (quality) => (quality === 'legend' ? '質變' : QUALITIES.find((q) => q.id === quality).name);
const offerName = (offer) => {
  const { skill, mod } = parseCard(offer.cardId);
  return `${qualityName(offer.quality)}｜${skill.name}・${mod.name}`;
};

// 身上的效果：增益綠、減益紅、嘲諷藍。可疊層的顯示層數，其餘顯示剩餘回合。
function chipsOf(u) {
  return Object.values(u.buffs ?? {}).map((b) => {
    const cls = b.kind === 'taunt' ? 'taunt' : b.debuff ? 'bad' : 'good';
    const count = b.cap > 1 ? `×${b.stacks}` : b.decay === 'turns' ? b.turns : '';
    return `<span class="chip ${cls}">${b.label} ${count}</span>`;
  }).join('');
}

// 技能標籤：滑鼠移上去看目前數值；我方會顯示這招總共疊了幾層。
function skillTags(u) {
  return Object.keys(u.skills).map((id) => {
    const skill = SKILLS[id];
    const stacks = u.stacks?.[id] ?? 0;
    const cls = stacks > 0 ? 'owned max' : 'owned';
    const star = u.legends?.[id] ? '★' : '';
    return `<span class="skill ${cls}" title="${skill.desc(u.skills[id])}">${u.side === 'hero' ? crest(u.id) : ''}${star}${skill.name}${stacks > 0 ? ` +${stacks}` : ''}</span>`;
  }).join('');
}

function unitCard(u, entry) {
  const classes = [
    'unit',
    u.hp <= 0 && 'dead',
    entry?.actor === u.id && 'acting',
    entry?.targets?.includes(u.id) && entry.kind === 'hit' && 'hit',
  ].filter(Boolean).join(' ');
  const hpPct = (u.hp / u.maxHp) * 100;
  const floats = (entry?.floats ?? []).filter((f) => f.id === u.id)
    .map((f) => `<span class="float ${f.cls}">${f.text}</span>`).join('');
  return `
    <div class="${classes}">
      <img class="unit-sprite" src="${spriteUrl(u)}" alt="">
      <div class="info">
        <div class="name">${u.name}${u.role ? `<span class="role">${FACTIONS[u.faction].name}・${u.role}</span>` : ''}</div>
        <div class="bar"><div class="hp" style="width:${hpPct}%"></div></div>
        <div class="nums">${u.hp} / ${u.maxHp}　攻 ${u.atk}　防 ${u.def}　速 ${u.spd}</div>
        <div class="chips">${chipsOf(u)}</div>
        <div class="skills">${skillTags(u)}</div>
      </div>
      ${floats}
    </div>`;
}

export function renderUnits(units, entry = null, centerText = '', cue = null, fieldUnits = units) {
  $('heroes').innerHTML = units.filter((u) => u.side === 'hero').map((u) => unitCard(u, entry)).join('');
  $('enemies').innerHTML = units.filter((u) => u.side === 'enemy').map((u) => unitCard(u, entry)).join('');
  drawField(fieldUnits, entry, centerText, cue);
}

export function renderStages(run) {
  const displayedStage = run.stage;
  setFieldStage(displayedStage, STAGES.length);
  $('stages').innerHTML = STAGES.map((stage, i) => {
    const n = i + 1;
    const state = n < displayedStage || run.phase === 'cleared' || (run.phase === 'pick' && n === displayedStage) ? 'done' : n === displayedStage ? 'now' : '';
    return `<span class="stage ${state} ${stage.boss ? 'boss' : ''}" ${state === 'now' ? 'aria-current="step"' : ''}>${stage.boss ? '王' : n}</span>`;
  }).join('');
  $('footer').innerHTML = run.seed ? `種子 ${run.seed} · <a href="?seed=${run.seed}&amp;team=${run.team.join(',')}">重玩此局</a>` : '';
}

const roundText = (entry) => (entry.round > 0 ? `回合 ${entry.round} / ${entry.maxRounds}` : '開場');

// 依序播放戰報。回傳的 skip() 會直接跳到結果。
export function playLog(log, getSpeed, onDone) {
  document.body.dataset.screen = 'battle';
  $('panel').replaceChildren();
  $('battle-notes').hidden = false;
  $('battle-notes').open = false;
  $('log').replaceChildren();
  const moment = $('field-moment');
  const region = $('region').textContent;
  moment.innerHTML = `<span>出戰</span><strong>${region}</strong>`;
  moment.dataset.beat = 'depart';
  sound('depart');
  battleMusic();
  let impactTimer;
  const victory = log.at(-1).text === '勝利';
  const ending = () => {
    stopMusic();
    moment.textContent = victory ? '戰鬥勝利' : log.at(-1).text;
    moment.dataset.beat = victory ? 'victory' : 'over';
    if (victory) sound('victory');
  };
  const logEl = $('log');
  let index = 0;
  let timer = null;
  let finished = false;

  const appendLine = (entry) => {
    const line = document.createElement('div');
    line.className = entry.kind;
    line.textContent = entry.boost?.bash ? `${entry.text}（含盾擊破綻 +${entry.boost.bash}）` : entry.text;
    logEl.appendChild(line);
  };
  const show = (entry, cue) => {
    appendLine(entry);
    logEl.scrollTop = logEl.scrollHeight;
    renderUnits(entry.units, entry, roundText(entry), cue);
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    clearTimeout(impactTimer);
    moment.replaceChildren();
    delete moment.dataset.beat;
    onDone();
  };

  const step = () => {
    if (index >= log.length) { finish(); return; }
    const entry = log[index];
    const action = combatCue(entry);
    const intro = index === 0;
    const duration = intro ? Math.max(580, 1130 / getSpeed()) : entry.kind === 'end' ? 1050 : (action?.duration ?? DELAY[entry.kind]) / getSpeed();
    if (index === 1) { moment.replaceChildren(); delete moment.dataset.beat; }
    if (entry.kind === 'end') ending();
    if (entry.kind === 'heal') sound('heal');
    if (action?.pose === 'raise') sound('raise');
    if (entry.kind === 'hit') {
      const timbre = action?.pose === 'block' ? 'guard' : action?.pose === 'bash' ? 'bash' : action?.attack === 'bolt' ? 'bolt' : 'hit';
      impactTimer = setTimeout(() => sound(timbre), action ? duration * .38 : 0);
    }
    const cue = action && { ...action, duration, previousUnits: log[index - 1]?.units };
    index += 1;
    show(entry, cue);
    timer = setTimeout(step, duration);
  };

  step();
  return {
    skip() {
      if (finished || index >= log.length) return;
      clearTimeout(timer);
      clearTimeout(impactTimer);
      ending();
      log.slice(index).forEach(appendLine);
      const last = log[log.length - 1];
      renderUnits(last.units, last, roundText(last));
      logEl.scrollTop = logEl.scrollHeight;
      index = log.length;
      timer = setTimeout(finish, 850);
    },
  };
}

// 一般加成分三類：機率、威力（加 %，會擲品質）、擴充（加數量，品質固定）。
const kindOf = (mod) => {
  if (mod.tier) return '擴充';
  if (mod.param === 'chance' || mod.param === 'good') return '機率';
  return '威力';
};

function legendCard(run, offer, lastStats) {
  const { skillId, skill, mod } = parseCard(offer.cardId);
  const owner = heroDef(skill.owner);
  return `
    <div class="owner">${crest(owner.id)}<span>${owner.name} · ${skill.name}</span><span class="type">${TYPE_LABEL[skill.type]}</span></div>
    <div class="body">
      <div class="kind"><span class="badge">質變</span></div>
      <h3>${mod.name}</h3>
      <div class="change legend-text">${mod.text}</div>
      <p class="last">上一場〈${skill.name}〉：${contributionOf(lastStats, skillId)}</p>

    </div>`;
}

function buffCard(run, offer, lastStats) {
  const { skillId, skill, mod } = parseCard(offer.cardId);
  const owner = heroDef(skill.owner);
  const { before, after } = previewCard(run, offer.cardId, amountOf(offer));
  const fmt = FORMAT[mod.fmt];
  const kind = kindOf(mod);
  const taken = stacksOf(run, offer.cardId) > 0;
  return `
    <div class="owner">${crest(owner.id)}<span>${owner.name} · ${skill.name}</span><span class="type">${TYPE_LABEL[skill.type]}</span></div>
    <div class="body">
      <div class="kind"><span class="badge">${qualityName(offer.quality)}</span>${kind}${taken ? '<span class="stacked">已拿過</span>' : ''}</div>
      <h3>${mod.name}</h3>
      <div class="change">${mod.label}<br><b>${fmt(before)}</b> → <b class="after">${fmt(after)}</b></div>
      <p class="last">上一場〈${skill.name}〉：${contributionOf(lastStats, skillId)}</p>

    </div>`;
}

function offerCard(run, offer, index, lastStats) {
  const inner = offer.quality === 'legend' ? legendCard(run, offer, lastStats) : buffCard(run, offer, lastStats);
  const owner = parseCard(offer.cardId).skill.owner;
  return `<button class="offer q-${offer.quality}" data-owner="${owner}" data-index="${index}"><span class="engraving" aria-hidden="true">${crest(owner)}</span>${inner}</button>`;
}

function statsBlock(stats, title) {
  const rows = statRows(stats);
  if (rows.length === 0) return '';
  const max = rows[0].value;
  const bars = rows.map((row) => `
    <div class="stat">
      <span class="stat-label">${row.label}</span>
      <span class="track"><span class="fill ${row.kind}" style="width:${(row.value / max) * 100}%"></span></span>
      <span class="stat-val">${row.value}</span>
    </div>`).join('');
  return `<div class="stats"><h4>${title}</h4>${bars}</div>`;
}

export function showPick(run, onPick, lastStats) {
  document.body.dataset.screen = 'pick';
  const nextStage = STAGES[run.stage];
  const foes = nextStage.enemies.map((key) => ENEMIES[key].name).join('、');
  const pickNo = run.picks.filter((p) => p.stage === run.stage).length + 1;
  const lastPick = pickNo > 1 ? parseCard(run.picks.at(-1).cardId) : null;
  const receipt = lastPick ? `<span class="receipt" role="status">${crest(lastPick.skill.owner)}${heroDef(lastPick.skill.owner).name} · ${lastPick.skill.name} 已強化〈${lastPick.mod.name}〉</span>` : '';
  $('panel').innerHTML = `
    <div class="reward-head"><h2 class="panel-title">選擇戰技 <small>${pickNo} / ${RULES.picksPerBattle}</small></h2>${receipt}</div>
    <p class="hint">全隊已回復 ${Math.round(RULES.recoverRatio * 100)}% 血量。下一場：${foes}${nextStage.boss ? '（王）' : ''}</p>
    <div class="offers">${run.offers.map((offer, i) => offerCard(run, offer, i, lastStats)).join('')}</div>
    <details class="contributions"><summary>查看三張戰技的技能說明</summary>
      ${run.offers.map(offer => {
        const { skill, skillId, mod } = parseCard(offer.cardId);
        return `<p><b>${mod.name} · ${skill.name}</b>　${skill.desc(paramsOf(run, skillId))}</p>`;
      }).join('')}</details>
    <details class="contributions"><summary>上一場誰在出力</summary>${statsBlock(lastStats, '技能貢獻')}</details>`;
  sound('draw');
  const hand = $('panel').querySelector('.offers');
  const cards = [...hand.querySelectorAll('.offer')];
  cards.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (hand.classList.contains('decided')) return;
      hand.classList.add('decided');
      cards.forEach(card => { card.disabled = true; });
      btn.classList.add('taken');
      const owner = btn.dataset.owner;
      const target = $('formation').querySelector(`[data-unit="${owner}"]`);
      target.classList.add('receiving');
      const badge = document.createElement('span');
      badge.className = 'gift-crest';
      badge.innerHTML = crest(owner);
      target.querySelector('.model').append(badge);
      sound('take');
      const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
      if (!reduced) {
        const from = btn.querySelector('.owner .crest').getBoundingClientRect();
        const to = badge.getBoundingClientRect();
        badge.animate([
          { transform: `translate(${from.x - to.x}px,${from.y - to.y}px) scale(.6)`, opacity: .8 },
          { transform: 'translate(0,0) scale(1.2)', opacity: 1, offset: .73 },
          { transform: 'translate(0,0) scale(1)', opacity: 1 }
        ], { duration: 550, easing: 'ease-out' });
      }
      setTimeout(() => {
        onPick(run.offers[Number(btn.dataset.index)]);
        $('panel').querySelector('.offer')?.focus({ preventScroll: true });
      }, reduced ? 180 : 920);
    });
  });
}

function buildSummary(run) {
  return run.team.map(heroDef).map((def) => {
    const rows = def.skills.map((skillId) => {
      const skill = SKILLS[skillId];
      const params = paramsOf(run, skillId);
      const taken = skill.mods
        .filter((mod) => stacksOf(run, `${skillId}:${mod.id}`) > 0)
        .map((mod) => (mod.legend
          ? `<b class="gold">★${mod.name}</b>`
          : `${mod.name}（${mod.label} ${FORMAT[mod.fmt](params[mod.param])}）`))
        .join('、');
      return `${skill.name}：${taken || '<span class="none">沒拿</span>'}`;
    }).join('<br>');
    return `<div><h4 style="color:${def.color}">${def.name}</h4>${rows}</div>`;
  }).join('');
}

function pickHistory(run) {
  if (run.picks.length === 0) return '';
  const rows = run.picks.map((p) => {
    const others = p.offers.filter((o) => o.cardId !== p.cardId).map(offerName).join('、');
    return `第 ${p.stage} 場後：選〈${offerName(p)}〉（沒選：${others || '無'}）`;
  });
  return `<div class="history">${rows.join('<br>')}</div>`;
}

const FAIL_REASON = { lose: '全隊倒下', timeout: `${RULES.maxRounds} 回合內沒打完` };

export function showEnd(run, onRestart, totals) {
  document.body.dataset.screen = 'end';
  const title = run.phase === 'cleared' ? '通關！' : `止步第 ${run.stage} 場：${FAIL_REASON[run.lastOutcome]}`;
  $('panel').innerHTML = `
    <h2 class="panel-title">${title}</h2>
    <p class="hint">這局疊了什麼、每次選了什麼：</p>
    <div class="build">${buildSummary(run)}</div>
    ${statsBlock(totals, '整局累計：誰在出力')}
    ${pickHistory(run)}
    <button class="big" id="restart">再來一局</button>`;
  $('restart').addEventListener('click', onRestart);
}

function heroPick(def, chosen, full) {
  return `<button class="hero-pick ${chosen ? 'chosen' : ''}" data-hero="${def.id}" aria-pressed="${chosen}"
      ${full && !chosen ? 'disabled' : ''}>
    <img src="${spriteUrl(def)}" alt="">
    <span class="recruit-name" data-owner="${def.id}">${crest(def.id)}${def.name}</span>
    <small>${def.role}${def.factionCore ? ' · 陣營' : ''}</small>
    ${chosen ? '<span class="pick-mark" aria-hidden="true">✓</span>' : ''}
  </button>`;
}

function heroGuide(def) {
  return `<details class="guide"><summary>${def.name} · ${def.role}</summary>
    <p>生命 ${def.maxHp}　攻 ${def.atk}　防 ${def.def}　速 ${def.spd}</p>
    ${def.skills.map((id) => {
      const skill = SKILLS[id];
      return `<p><strong>${skill.name}</strong>　${TYPE_LABEL[skill.type]}<br>${skill.desc(skill.base)}</p>`;
    }).join('')}</details>`;
}

// 立繪展示與上場名單分開；解除已選角色後即可換人。
export function showTeamSelect(team, onToggle, onStart, notice = '') {
  document.body.dataset.screen = 'select';
  const full = team.length === RULES.teamSize;
  const rows = Object.entries(FACTIONS).map(([id, faction]) => `
    <h3 class="faction">${faction.name}</h3>
    <div class="recruit-grid">${HEROES.filter((h) => h.faction === id).map((h) => heroPick(h, team.includes(h.id), full)).join('')}</div>`).join('');
  $('panel').innerHTML = `<div class="muster">
    <figure class="cover"><a href="art/portraits/shieldguard.webp" target="_blank" rel="noopener" aria-label="查看盾衛全身立繪"><img src="art/portraits/shieldguard.webp" alt="金色高馬尾的王國盾衛倚在塔盾旁，正摘下手套"></a>
    <figcaption>${crest('tank')}<small>王國騎士</small><b>盾衛</b></figcaption></figure>
    <div class="selection"><div class="section-heading"><h2>出戰編成</h2><span>${team.length} / ${RULES.teamSize} 人</span></div>
    <p class="hint">選三位角色連戰九場。點已選角色可換人。</p><p id="selection-notice" class="hint warn" hidden></p>
    ${rows}<button class="big" id="start" ${full ? '' : 'disabled'}>開始戰鬥</button></div>
    </div><details class="handbook"><summary>角色技能與數值</summary>
    <div class="guide-grid">${HEROES.map(heroGuide).join('')}</div></details>`;
  if (notice) {
    $('selection-notice').textContent = notice;
    $('selection-notice').hidden = false;
  }
  $('panel').querySelectorAll('.hero-pick').forEach((btn) => {
    btn.addEventListener('click', () => onToggle(btn.dataset.hero));
  });
  $('start').addEventListener('click', onStart);
}
