// 戰鬥狀態的基本操作。狀態一律不原地修改，每個函式回傳新的狀態。
//
// 單位身上的效果統一放在 buffs：{ key: { kind, label, value, stacks, cap, turns, decay, debuff, from, shred } }
//   kind：allOut 造成傷害、basicOut 普攻造成傷害、allIn 受到傷害、basicIn 受到普攻傷害、
//         skillIn 受到技能傷害（普攻以外）、taunt 嘲諷、ward 有人替他分擔傷害、
//         mute 無法發動主動技、charge 純計數（例如怒意）
//   decay：'turns' 每回合持續 -1、'stack' 每回合層數 -1、'none' 不消失
//   debuff：對身上的人不利（畫面標紅，〈冥契〉〈魂火〉會讀）；from：哪一招給的（統計減傷用）；
//   shred：每層降低多少防禦
import { RULES } from './data.js';

export const pct = (v) => `${Math.round(v * 100)}%`;

// mulberry32：同一個種子重播結果相同，方便模擬與除錯。
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const getUnit = (s, id) => s.units.find((u) => u.id === id);

export const setUnit = (s, id, patch) => ({
  ...s,
  units: s.units.map((u) => (u.id === id ? { ...u, ...patch } : u)),
});

// 每筆戰報都帶當下的單位快照，畫面回放時直接照著畫。
export const addLog = (s, entry) => ({
  ...s,
  log: [...s.log, { ...entry, round: s.round, maxRounds: s.maxRounds, units: s.units }],
});

export const living = (s, side) => s.units.filter((u) => u.side === side && u.hp > 0);
export const foesOf = (s, u) => living(s, u.side === 'hero' ? 'enemy' : 'hero');
export const alliesOf = (s, u) => living(s, u.side);
export const isOver = (s) => living(s, 'hero').length === 0 || living(s, 'enemy').length === 0;

export const pickRandom = (s, list) => list[Math.floor(s.rng() * list.length)];
export const lowestRatio = (list) => list.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a));

export function pickTarget(s, u, ignoreTaunt = false) {
  const foes = foesOf(s, u);
  const taunters = ignoreTaunt ? [] : foes.filter((f) => f.buffs.taunt);
  return pickRandom(s, taunters.length ? taunters : foes);
}

// 抽 count 個不重複的目標（嘲諷只影響第一個）。
export function pickTargets(s, u, count) {
  const draw = (picked) => {
    const rest = foesOf(s, u).filter((f) => !picked.some((p) => p.id === f.id));
    if (picked.length === count || rest.length === 0) return picked;
    return draw([...picked, picked.length === 0 ? pickTarget(s, u) : pickRandom(s, rest)]);
  };
  return draw([]);
}

export const buffSum = (u, kind) =>
  Object.values(u.buffs).reduce((sum, b) => (b.kind === kind ? sum + b.value * b.stacks : sum), 0);

export const stacksOfBuff = (u, key) => u.buffs[key]?.stacks ?? 0;

export const debuffCount = (u) => Object.values(u.buffs).filter((b) => b.debuff).length;

// 加一層（或 add 層）效果；已有的話疊層、刷新持續回合，層數不超過 cap。
export function addBuff(s, id, key, { value = 0, cap = 1, turns = 1, decay = 'turns', add = 1, ...rest }) {
  const u = getUnit(s, id);
  if (!u || u.hp <= 0) return s;
  const stacks = Math.min(cap, stacksOfBuff(u, key) + add);
  return setUnit(s, id, { buffs: { ...u.buffs, [key]: { ...rest, value, cap, turns, decay, stacks } } });
}

// 〈冥契〉的持有者（跟 u 同隊、還活著）。
const covenantOf = (s, u) => s.units.find((a) => a.side === u.side && a.hp > 0 && a.skills?.covenant);

// 掛減益。施放者是幽冥角色、隊上的〈冥契〉有「延咒」時，算回合的減益會持續更久。
export function applyDebuff(s, srcId, tgtId, key, spec) {
  const src = getUnit(s, srcId);
  const timed = (spec.decay ?? 'turns') === 'turns';
  const extra = timed && src.faction === 'nether' ? covenantOf(s, src)?.skills.covenant.extend ?? 0 : 0;
  return addBuff(s, tgtId, key, { ...spec, turns: (spec.turns ?? 1) + extra, debuff: true });
}

const decayBuff = (b) => {
  if (b.decay === 'none') return b;
  if (b.decay === 'stack') return b.stacks > 1 ? { ...b, stacks: b.stacks - 1 } : null;
  return b.turns > 1 ? { ...b, turns: b.turns - 1 } : null;
};

export function decayBuffs(s) {
  return {
    ...s,
    units: s.units.map((u) => {
      if (u.hp <= 0) return u;
      const kept = Object.entries(u.buffs).map(([key, b]) => [key, decayBuff(b)]).filter(([, b]) => b);
      return { ...u, buffs: Object.fromEntries(kept) };
    }),
  };
}

// 〈蓄勢〉：蓄勢期間，同隊任何人被打，持有者就累積 1 層怒意。
function gainWrath(s, tgtId) {
  const side = getUnit(s, tgtId).side;
  const holder = s.units.find((u) => u.side === side && u.hp > 0 && u.skills?.wrath);
  if (!holder || s.round < 1 || s.round > holder.skills.wrath.window) return s;
  return addBuff(s, holder.id, 'wrath', { kind: 'charge', label: '怒意', cap: holder.skills.wrath.cap, decay: 'none' });
}

const positive = (u, kind) =>
  Object.values(u.buffs).reduce((sum, b) => (b.kind === kind && b.value > 0 ? sum + b.value * b.stacks : sum), 0);

// 〈魂契〉：巫妖的技能增傷，「瀕死狂熱」讓血越少加越多。
function pactAmp(src) {
  const p = src.skills?.pact;
  return p ? 1 + p.amp + p.frenzy * (1 - src.hp / src.maxHp) * 10 : 1;
}

// 〈冥契〉：幽冥角色打身上有減益的敵人時增傷。
function covenantAmp(s, src, tgt) {
  const p = src.faction === 'nether' ? covenantOf(s, src)?.skills.covenant : null;
  const count = debuffCount(tgt);
  return p && count > 0 ? 1 + p.amp + p.each * count : 1;
}

const shredOf = (u) => Math.min(1, Object.values(u.buffs).reduce((sum, b) => sum + (b.shred ?? 0) * b.stacks, 0));

// 這一下被減傷效果（堅守、衰弱、虛弱…）擋掉多少，依各效果的量分攤，統計用。
function savedBy(src, tgt, total, reduction) {
  const cuts = [
    ...Object.values(src.buffs).filter((b) => b.kind === 'allOut'),
    ...Object.values(tgt.buffs).filter((b) => b.kind === 'allIn'),
  ].map((b) => ({ from: b.from, size: -b.value * b.stacks })).filter((c) => c.from && c.size > 0);
  const whole = cuts.reduce((sum, c) => sum + c.size, 0);
  if (reduction >= 1 || whole === 0) return {};
  const saved = Math.round(total / reduction) - total;
  return cuts.reduce((acc, c) => ({ ...acc, [c.from]: (acc[c.from] ?? 0) + Math.round((saved * c.size) / whole) }), {});
}

// 質變卡〈冤魂不散〉：敵人倒下時，身上的減益轉給另一名敵人（層數取多的那邊）。
function passDebuffs(s, srcId, dead) {
  const src = getUnit(s, srcId);
  const holder = covenantOf(s, src);
  const debuffs = Object.entries(dead.buffs).filter(([, b]) => b.debuff && b.kind !== 'mute');
  const heirs = s.units.filter((u) => u.side === dead.side && u.hp > 0);
  if (src.side === dead.side || !(holder?.skills.covenant.pass > 0) || debuffs.length === 0 || heirs.length === 0) return s;
  const heir = pickRandom(s, heirs);
  const buffs = debuffs.reduce((acc, [key, b]) => (stacksOfBuff(heir, key) >= b.stacks ? acc : { ...acc, [key]: b }), heir.buffs);
  return addLog(setUnit(s, heir.id, { buffs }), {
    kind: 'status', actor: holder.id, targets: [heir.id], source: 'covenant', cast: true,
    text: `${holder.name}【冤魂不散】${dead.name} 的減益轉移給 ${heir.name}`,
  });
}

// 直接扣血並寫戰報（不再算攻防）。死亡時清空身上的效果。
export function loseHp(s, srcId, tgtId, amount, { label, source, cls = 'dmg', saved = {}, boost = {} }) {
  const tgt = getUnit(s, tgtId);
  const hp = Math.max(0, tgt.hp - amount);
  const hit = addLog(setUnit(s, tgtId, { hp, buffs: hp === 0 ? {} : tgt.buffs }), {
    kind: 'hit',
    actor: srcId,
    targets: [tgtId],
    // 統計用：這一下是哪一招打的、打了多少、各減傷效果省了多少、被動增傷（魂契、冥契）多打了多少。
    source,
    amount,
    saved,
    boost,
    floats: [{ id: tgtId, text: `-${amount}`, cls }],
    text: `${label} → ${tgt.name} -${amount}`,
  });
  if (hp > 0) return hit;
  return addLog(passDebuffs(hit, srcId, tgt), { kind: 'death', targets: [tgtId], text: `${tgt.name} 倒下` });
}

// 〈替身〉：tgt 身上有替身、守墓人還活著時，回傳替他分擔的守墓人。
function guardianOf(s, src, tgt) {
  if (!tgt.buffs.stand || src.side === tgt.side) return null;
  return s.units.find((u) => u.side === tgt.side && u.hp > 0 && u.id !== tgt.id && u.skills?.stand) ?? null;
}

// opts: label（戰報前綴）、source（統計用的技能 id）、basic（是否算普攻）、base（取代攻擊力的基礎值）、cls、
//       noReflect（這一下是反傷／反擊，不會再引發反傷／反擊）
export function damage(s, srcId, tgtId, mult, opts = {}) {
  const src = getUnit(s, srcId);
  const tgt = getUnit(s, tgtId);
  if (!tgt || tgt.hp <= 0) return { s, dealt: 0 };

  const basic = opts.basic ?? false;
  const out = Math.max(RULES.minDamageDealt, 1 + buffSum(src, 'allOut'));
  const taken = Math.max(RULES.minDamageTaken, 1 + buffSum(tgt, 'allIn'));
  const typeAmp = basic
    ? (1 + buffSum(src, 'basicOut')) * (1 + buffSum(tgt, 'basicIn'))
    : 1 + buffSum(tgt, 'skillIn');
  const passive = { pact: basic ? 1 : pactAmp(src), covenant: covenantAmp(s, src, tgt) };
  const def = tgt.def * (1 - shredOf(tgt));
  const roll = 1 + (s.rng() * 2 - 1) * RULES.variance;
  const raw = (opts.base ?? src.atk) * mult * (100 / (100 + def)) * roll;
  const unrounded = raw * out * taken * typeAmp * passive.pact * passive.covenant;
  const total = Math.max(1, Math.round(unrounded));
  const boost = Object.fromEntries(
    Object.entries(passive).filter(([, amp]) => amp > 1).map(([key, amp]) => [key, Math.round(total * (1 - 1 / amp))]),
  );
  const reduction = (out / (1 + positive(src, 'allOut'))) * (taken / (1 + positive(tgt, 'allIn')));

  const guardian = guardianOf(s, src, tgt);
  const moved = guardian ? Math.floor(total * tgt.buffs.stand.value) : 0;
  // 用同一個傷害骰扣回破綻的倍率，記錄在這次命中上，包含致死一擊。
  const opening = tgt.buffs.bash;
  if (opening && (opening.kind === 'allIn' || basic)) {
    const bonus = opening.value * opening.stacks;
    const ratio = opening.kind === 'allIn'
      ? Math.max(RULES.minDamageTaken, 1 + buffSum(tgt, 'allIn') - bonus) / taken
      : 1 - bonus / (1 + buffSum(tgt, 'basicIn'));
    const withoutOpening = Math.max(1, Math.round(unrounded * ratio));
    const shareWithout = guardian ? Math.floor(withoutOpening * tgt.buffs.stand.value) : 0;
    const extra = (total - moved) - (withoutOpening - shareWithout);
    if (extra > 0) boost.bash = extra;
  }
  // 分擔的部分改用守墓人的防禦計算。
  const carried = guardian ? Math.round((moved * (100 + def)) / (100 + guardian.def)) : 0;
  const hit = loseHp(s, srcId, tgtId, total - moved, {
    label: opts.label, source: opts.source ?? 'basic', cls: opts.cls, saved: savedBy(src, tgt, total, reduction), boost,
  });
  const reacted = getUnit(hit, tgtId).hp > 0
    ? counterSpike(reflectThorn(gainWrath(hit, tgtId), srcId, tgtId, opts), srcId, tgtId, opts)
    : hit;
  return { s: carried > 0 ? shareTo(reacted, srcId, guardian.id, tgt, carried, opts) : reacted, dealt: total };
}

// 〈替身〉分擔來的傷害直接扣在守墓人身上。質變卡〈亡者之軀〉減半、〈代償〉會引發反擊。
function shareTo(s, srcId, guardianId, tgt, moved, opts) {
  const guardian = getUnit(s, guardianId);
  if (guardian.hp <= 0) return s;
  const soften = guardian.skills.stand.soften > 0;
  const amount = soften ? Math.max(1, Math.round(moved * RULES.softenMult)) : moved;
  const hit = loseHp(s, srcId, guardianId, amount, {
    label: `${guardian.name}【替身】替 ${tgt.name} 承受`, source: 'stand', saved: soften ? { stand: moved - amount } : {},
  });
  const alive = getUnit(hit, guardianId).hp > 0;
  return alive && guardian.skills.spike?.proxy > 0 ? counterSpike(hit, srcId, guardianId, opts) : hit;
}

// 質變卡〈荊棘壁壘〉：堅守還在時，打盾衛的敵人吃反傷。反傷本身不會再觸發反傷。
function reflectThorn(s, srcId, tgtId, opts) {
  const src = getUnit(s, srcId);
  const tgt = getUnit(s, tgtId);
  const active = tgt.skills?.guard?.thorn > 0 && tgt.buffs.guard;
  if (opts.noReflect || !active || src.side === tgt.side || src.hp <= 0) return s;
  return damage(s, tgtId, srcId, RULES.thornMult, {
    base: tgt.def, label: `${tgt.name}【荊棘壁壘】`, source: 'guard', noReflect: true,
  }).s;
}

// 〈骨刺〉：守墓人被敵人打到時有機率反擊；有「蝕骨」時讓對方造成的傷害降低。
function counterSpike(s, srcId, tgtId, opts) {
  const src = getUnit(s, srcId);
  const tgt = getUnit(s, tgtId);
  const p = tgt.skills?.spike;
  if (opts.noReflect || !p || src.side === tgt.side || src.hp <= 0 || tgt.hp <= 0 || s.rng() >= p.chance) return s;
  const hit = damage(s, tgtId, srcId, p.mult, {
    base: tgt.atk + tgt.def, label: `${tgt.name}【骨刺】反擊`, source: 'spike', noReflect: true,
  }).s;
  if (!(p.sap > 0)) return hit;
  return applyDebuff(hit, tgtId, srcId, 'sap', { kind: 'allOut', label: '虛弱', value: -p.sap, turns: 2, from: 'spike' });
}

export function heal(s, srcId, tgtId, amount, label, source) {
  const tgt = getUnit(s, tgtId);
  if (!tgt || tgt.hp <= 0) return s;
  const gain = Math.min(tgt.maxHp - tgt.hp, Math.round(amount));
  if (gain <= 0) return s;
  return addLog(setUnit(s, tgtId, { hp: tgt.hp + gain }), {
    kind: 'heal',
    actor: srcId,
    targets: [tgtId],
    source,
    amount: gain,
    floats: [{ id: tgtId, text: `+${gain}`, cls: 'heal' }],
    text: `${label} → ${tgt.name} +${gain}`,
  });
}
