// 技能效果。每個函式收 (狀態, 施放者, 該技能目前的參數)，回傳新狀態；不發動時原樣回傳。
// 發動時的戰報帶 source（技能 id），統計「這招發動幾次」用。
import { RULES } from './data.js';
import {
  pct, getUnit, setUnit, addLog, foesOf, alliesOf, pickTarget, pickTargets, pickRandom, lowestRatio,
  addBuff, applyDebuff, stacksOfBuff, debuffCount, damage, loseHp, heal,
} from './core.js';

const tag = (u, name) => `${u.name}【${name}】`;

const cast = (s, u, skillId, text, targets = []) =>
  addLog(s, { kind: 'status', actor: u.id, targets, source: skillId, cast: true, text });

function hitAll(s, u, mult, label, source) {
  return foesOf(s, u).reduce((acc, f) => damage(acc, u.id, f.id, mult, { label, source }).s, s);
}

// 主動技：輪到自己行動時，先過機率判定（沒有 chance 的視為必定）再呼叫。
export const ACTIVE = {
  bash(s, u, p) {
    return pickTargets(s, u, p.targets).reduce((acc, t) => {
      const hit = damage(acc, u.id, t.id, p.mult, { label: tag(u, '盾擊'), source: 'bash' }).s;
      if (getUnit(hit, t.id).hp <= 0) return hit;
      // 質變卡〈弱點曝露〉：破綻從「只吃普攻」變成「吃所有傷害」。
      const kind = p.expose > 0 ? 'allIn' : 'basicIn';
      const marked = applyDebuff(hit, u.id, t.id, 'bash', { kind, label: '破綻', value: p.per, cap: p.cap, turns: 3 });
      const scope = p.expose > 0 ? '所有傷害' : '普攻';
      return cast(marked, u, 'bash', `${t.name} 破綻 ${stacksOfBuff(getUnit(marked, t.id), 'bash')} 層（受到${scope} +${pct(p.per)}／層）`, [t.id]);
    }, s);
  },

  edge(s, u, p) {
    const next = addBuff(s, u.id, 'edge', { kind: 'basicOut', label: '劍勢', value: p.per, cap: p.cap, turns: p.turns });
    const stacks = stacksOfBuff(getUnit(next, u.id), 'edge');
    return cast(next, u, 'edge', `${tag(u, '劍勢')} ${stacks} 層，普攻傷害 +${pct(p.per * stacks)}`, [u.id]);
  },

  order(s, u, p) {
    if (s.round > p.window) return s;
    const chosen = [...alliesOf(s, u)].sort((a, b) => b.atk - a.atk).slice(0, p.targets);
    // 質變卡〈戰意延續〉：每過一回合，號令再加一截。
    const amp = p.amp + (p.ramp > 0 ? RULES.rampPerRound * (s.round - 1) : 0);
    // 陣營加成：號令對象是王國角色時，增傷再多一截。
    const ampFor = (a) => amp * (a.faction === 'kingdom' ? 1 + p.kin : 1);
    const next = chosen.reduce(
      (acc, a) => addBuff(acc, a.id, 'order', { kind: 'allOut', label: '號令', value: ampFor(a), turns: 1 }),
      s,
    );
    const names = chosen.map((a) => `${a.name} +${pct(ampFor(a))}`).join('、');
    return cast(next, u, 'order', `${tag(u, '聖戰號令')} 傷害：${names}`, chosen.map((a) => a.id));
  },

  // 質變卡〈二重唱〉：祝禱發動後有機率再來一次（只會多一次）。
  prayer(s, u, p) {
    const first = prayerOnce(s, u, p);
    const again = p.encore > 0 && getUnit(first, u.id).hp > 0 && foesOf(first, u).length > 0 && first.rng() < RULES.encoreChance;
    return again ? prayerOnce(first, getUnit(first, u.id), p, '二重唱') : first;
  },

  dice(s, u, p) {
    if (s.rng() < p.good) {
      // 質變卡〈大滿貫〉：好面有機率再翻倍。
      const jackpot = p.jackpot > 0 && s.rng() < RULES.jackpotChance;
      const t = pickTarget(s, u);
      const announced = cast(s, u, 'dice', `${tag(u, '命運骰')} ${jackpot ? '大滿貫！！' : '好面！'}`);
      return damage(announced, u.id, t.id, p.mult * (jackpot ? RULES.jackpotMult : 1), { label: jackpot ? '大滿貫' : '命運骰', source: 'dice', cls: 'crit' }).s;
    }
    const ally = pickRandom(s, alliesOf(s, u));
    if (p.safe > 0) return heal(s, u.id, ally.id, u.atk * p.backfire, `${tag(u, '命運骰')} 壞面轉成治療`, 'dice');
    return damage(s, u.id, ally.id, p.backfire, { label: `${tag(u, '命運骰')} 壞面反噬`, source: 'dice' }).s;
  },

  // ── 守墓人 ──
  drain(s, u, p) {
    const t = pickTarget(s, u);
    const { s: hit, dealt } = damage(s, u.id, t.id, p.mult, { base: u.atk + u.def, label: tag(u, '汲取'), source: 'drain' });
    const me = getUnit(hit, u.id);
    if (me.hp <= 0) return hit;
    const amount = dealt * p.leech;
    const healed = heal(hit, u.id, u.id, amount, tag(u, '汲取'), 'drain');
    // 質變卡〈分食〉：補過頭的量轉給血最少的隊友。
    const spare = amount - (me.maxHp - me.hp);
    const others = alliesOf(healed, u).filter((a) => a.id !== u.id && a.hp < a.maxHp);
    if (!(p.overflow > 0) || spare <= 0 || others.length === 0) return healed;
    return heal(healed, u.id, lowestRatio(others).id, spare, `${tag(u, '汲取')}（分食）`, 'drain');
  },

  // ── 巫妖 ──
  soulfire(s, u, p) {
    const targets = pickTargets(s, u, p.targets);
    const paid = payPact(s, u, targets[0].id);
    return targets.reduce((acc, t) => {
      const target = getUnit(acc, t.id);
      if (getUnit(acc, u.id).hp <= 0 || target.hp <= 0) return acc;
      // 質變卡〈噬咒〉：目標身上有減益就加倍。
      const hexed = p.hexed > 0 && debuffCount(target) > 0;
      const mult = p.mult * (hexed ? RULES.hexedMult : 1);
      const hit = damage(acc, u.id, t.id, mult, { label: `${tag(u, '魂火')}${hexed ? '（噬咒）' : ''}`, source: 'soulfire', cls: hexed ? 'crit' : 'dmg' }).s;
      return chainFrom(hit, u.id, t.id, mult);
    }, paid);
  },

  // ── 咒術師 ──
  weaken(s, u, p) {
    const chosen = [...foesOf(s, u)].sort((a, b) => b.atk - a.atk).slice(0, p.targets);
    return chosen.reduce((acc, t) => {
      const cursed = applyDebuff(acc, u.id, t.id, 'weaken', { kind: 'allOut', label: '衰弱', value: -p.per, cap: p.cap, turns: 3, from: 'weaken' });
      const stacks = stacksOfBuff(getUnit(cursed, t.id), 'weaken');
      // 質變卡〈緘默〉：疊滿就封住主動技，只管這一回合。
      const muted = p.mute > 0 && stacks >= p.cap;
      const next = muted ? addBuff(cursed, t.id, 'mute', { kind: 'mute', label: '封技', turns: 1, debuff: true }) : cursed;
      return cast(next, u, 'weaken', `${tag(u, '衰弱詛咒')} ${t.name} 衰弱 ${stacks} 層（造成傷害 -${pct(p.per * stacks)}）${muted ? '，無法發動技能' : ''}`, [t.id]);
    }, s);
  },

  // ── 敵方 ──
  snipe(s, u, p) {
    const t = lowestRatio(foesOf(s, u));
    return damage(s, u.id, t.id, p.mult, { label: tag(u, '狙擊'), source: 'snipe', cls: 'crit' }).s;
  },

  smash(s, u, p) {
    const t = pickTarget(s, u);
    return damage(s, u.id, t.id, p.mult, { label: tag(u, '重擊'), source: 'smash' }).s;
  },

  firerain: (s, u, p) => hitAll(s, u, p.mult, tag(u, '火雨'), 'firerain'),
  sweep: (s, u, p) => hitAll(s, u, p.mult, tag(u, '橫掃'), 'sweep'),

  mend(s, u, p) {
    const hurt = alliesOf(s, u).filter((a) => a.hp < a.maxHp);
    if (hurt.length === 0) return s;
    return heal(s, u.id, lowestRatio(hurt).id, u.atk * p.mult, tag(u, '巫療'), 'mend');
  },
};

function prayerOnce(s, u, p, title = '祝禱') {
  // 附加技：有〈鼓舞〉時，祝禱發動前先給全隊增傷。
  const rallied = p.rally > 0
    ? alliesOf(s, u).reduce((acc, a) => addBuff(acc, a.id, 'rally', { kind: 'allOut', label: '鼓舞', value: p.rally, turns: 2 }), s)
    : s;
  const note = p.rally > 0 ? `，全隊傷害 +${pct(p.rally)}` : '';
  const announced = cast(rallied, u, 'prayer', `${tag(u, title)} 治療全隊並攻擊全體敵人${note}`);
  const healed = alliesOf(announced, u).reduce((acc, a) => heal(acc, u.id, a.id, u.atk * p.mult, '祝禱', 'prayer'), announced);
  return hitAll(healed, getUnit(healed, u.id), p.mult, '祝禱', 'prayer');
}

// 〈魂契〉：每次施放魂火付一次代價。質變卡〈轉嫁〉改由魂火的第一個目標承受。
function payPact(s, u, targetId) {
  const p = u.skills.pact;
  if (!p) return s;
  const cost = Math.round(u.maxHp * p.cost);
  if (p.siphon > 0) return loseHp(s, u.id, targetId, cost, { label: `${tag(u, '魂契')} 轉嫁`, source: 'pact' });
  const paid = Math.min(cost, u.hp - 1);
  return paid > 0 ? loseHp(s, u.id, u.id, paid, { label: `${tag(u, '魂契')} 代價`, source: 'pact' }) : s;
}

// 〈連鎖〉：魂火命中後彈到其他敵人；只剩一個敵人時彈回原目標。
function chainFrom(s, uid, fromId, mult) {
  const u = getUnit(s, uid);
  const p = u.skills.chain;
  if (!p || u.hp <= 0 || foesOf(s, u).length === 0 || s.rng() >= p.chance) return s;
  return Array.from({ length: p.bounces }).reduce((acc, _, i) => {
    const foes = foesOf(acc.s, u);
    if (foes.length === 0) return acc;
    const others = foes.filter((f) => f.id !== acc.last);
    const t = pickRandom(acc.s, others.length > 0 ? others : foes);
    const m = mult * p.mult * (p.steady > 0 ? 1 : RULES.chainDecay ** i);
    return { s: damage(acc.s, uid, t.id, m, { label: `${tag(u, '連鎖')}`, source: 'chain' }).s, last: t.id };
  }, { s, last: fromId }).s;
}

// 追擊技：普攻命中後呼叫，tgtId 是剛被普攻的目標。要不要發動由各自判定。
export const CHASE = {
  chase(s, u, p, tgtId) {
    const t = getUnit(s, tgtId);
    const forced = t.hp / t.maxHp < p.line;
    if (!forced && s.rng() >= p.chance) return s;
    return damage(s, u.id, tgtId, p.mult, { label: `${tag(u, '追斬')}${forced ? '（獵殺）' : ''}`, source: 'chase', cls: forced ? 'crit' : 'dmg' }).s;
  },

  wrath(s, u, p, tgtId) {
    const stacks = stacksOfBuff(u, 'wrath');
    if (s.round <= p.window || stacks === 0) return s;
    // 質變卡〈怒濤〉：追擊改打全體。
    const targets = p.surge > 0 ? foesOf(s, u).map((f) => f.id) : [tgtId];
    return targets.reduce((acc, id) => damage(acc, u.id, id, stacks * p.per, {
      base: u.atk + u.def, label: `${tag(u, p.surge > 0 ? '怒濤' : '蓄勢')}（怒意 ${stacks} 層）`, source: 'wrath', cls: 'crit',
    }).s, s);
  },
};

// 開場技。
export const PREP = {
  stand(s, u, p) {
    const chosen = alliesOf(s, u).filter((a) => a.id !== u.id).sort((a, b) => a.maxHp - b.maxHp).slice(0, p.targets);
    if (chosen.length === 0) return s;
    const next = chosen.reduce(
      (acc, a) => addBuff(acc, a.id, 'stand', { kind: 'ward', label: '替身', value: p.share, turns: p.turns }),
      s,
    );
    return cast(next, u, 'stand', `${tag(u, '替身')} 替 ${chosen.map((a) => a.name).join('、')} 分擔 ${pct(p.share)} 傷害，${p.turns} 回合`, chosen.map((a) => a.id));
  },

  mark(s, u, p) {
    const foes = foesOf(s, u);
    const next = foes.reduce((acc, f) => applyDebuff(acc, u.id, f.id, 'mark', {
      kind: 'skillIn', label: '魂印', value: p.per, shred: p.shred, cap: p.layers, add: p.layers, decay: p.eternal > 0 ? 'none' : 'stack',
    }), s);
    return cast(next, u, 'mark', `${tag(u, '魂印')} 敵方全體魂印 ${p.layers} 層（受到技能傷害 +${pct(p.per * p.layers)}）`, foes.map((f) => f.id));
  },

  guard(s, u, p) {
    const taunted = addBuff(s, u.id, 'taunt', { kind: 'taunt', label: '嘲諷', turns: p.turns });
    const fortified = addBuff(taunted, u.id, 'guard', {
      kind: 'allIn', label: '堅守', value: -p.per, cap: p.layers, add: p.layers, decay: 'stack', from: 'guard',
    });
    return cast(fortified, u, 'guard', `${tag(u, '鐵壁')} 嘲諷 ${p.turns} 回合，堅守 ${p.layers} 層（受到傷害 -${pct(p.per * p.layers)}）`, [u.id]);
  },
};

// 回合結束生效。
export const ROUND_END = {
  rage(s, u, p) {
    const atk = Math.round(u.atk * (1 + p.gain));
    return addLog(setUnit(s, u.id, { atk }), { kind: 'status', actor: u.id, text: `${tag(u, '狂怒')} 攻擊提升到 ${atk}` });
  },
};
