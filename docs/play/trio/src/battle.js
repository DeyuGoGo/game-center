// 自動戰鬥：輸入雙方單位與種子，輸出整場戰報。不碰畫面，可以直接在 node 裡跑。
// 單位的 skills 是 { 技能 id: 該技能目前的參數 }，加成已經在外面算進參數裡。
import { RULES, flurryStart } from './data.js';
import { makeRng, getUnit, addLog, living, foesOf, isOver, pickTarget, stacksOfBuff, damage, decayBuffs } from './core.js';
import { ACTIVE, CHASE, PREP, ROUND_END } from './skills.js';

const skillIds = (u, handlers) => Object.keys(u.skills).filter((id) => handlers[id]);

const canAct = (s, id) => !isOver(s) && getUnit(s, id).hp > 0;

// 讓場上所有持有對應技能的單位依序觸發 handlers 裡的效果。
const triggerAll = (s, handlers) =>
  s.units.reduce((acc, unit) => {
    const u = getUnit(acc, unit.id);
    if (u.hp <= 0) return acc;
    return skillIds(u, handlers).reduce((inner, id) => handlers[id](inner, getUnit(inner, u.id), u.skills[id]), acc);
  }, s);

// 質變卡〈劍氣縱橫〉：劍勢滿層時，普攻濺射其他敵人。
function splash(s, u, targetId, mult) {
  const p = u.skills.edge;
  if (!p || !(p.splash > 0) || stacksOfBuff(getUnit(s, u.id), 'edge') < p.cap) return s;
  return foesOf(s, u)
    .filter((f) => f.id !== targetId)
    .reduce((acc, f) => damage(acc, u.id, f.id, mult * RULES.splashMult, { label: `${u.name}【劍氣縱橫】`, source: 'edge', basic: true }).s, s);
}

function basicAttack(s, id, mult = 1, source = 'basic', reapLeft = RULES.reapPerTurn) {
  const u = getUnit(s, id);
  const target = pickTarget(s, u);
  const label = source === 'flurry' ? `${u.name} 連擊` : `${u.name} 普攻`;
  const power = mult * (u.basicMult ?? 1);
  const afterHit = splash(damage(s, id, target.id, power, { label, source, basic: true }).s, u, target.id, power);

  const afterChase = skillIds(u, CHASE).reduce((acc, skillId) => {
    if (!canAct(acc, id) || getUnit(acc, target.id).hp <= 0) return acc;
    return CHASE[skillId](acc, getUnit(acc, id), u.skills[skillId], target.id);
  }, afterHit);

  // 質變卡〈收割〉：這一下（含追斬）打死目標，就立刻再普攻一次。
  const killed = getUnit(afterChase, target.id).hp <= 0;
  if (!(u.skills.chase?.reap > 0) || !killed || reapLeft === 0 || !canAct(afterChase, id)) return afterChase;
  const announced = addLog(afterChase, { kind: 'status', actor: id, source: 'chase', text: `${u.name}【收割】再攻擊一次` });
  return basicAttack(announced, id, 1, 'basic', reapLeft - 1);
}

// 〈連擊時刻〉：在指定回合內，普攻後必定再打 hits 下。
function flurryAttacks(s, id) {
  const p = getUnit(s, id).skills.flurry;
  if (!p || s.round < flurryStart(p) || s.round > flurryStart(p) + p.len - 1) return s;
  return Array.from({ length: p.hits }).reduce(
    (acc) => (canAct(acc, id) ? basicAttack(acc, id, p.mult, 'flurry') : acc),
    s,
  );
}

function takeTurn(s, id) {
  // 「封技」（〈衰弱詛咒〉的質變卡）：這回合不能發動主動技，照樣普攻。
  const actives = getUnit(s, id).buffs.mute ? [] : skillIds(getUnit(s, id), ACTIVE);
  const afterActives = actives.reduce((acc, skillId) => {
    if (!canAct(acc, id)) return acc;
    const u = getUnit(acc, id);
    const p = u.skills[skillId];
    return acc.rng() < (p.chance ?? 1) ? ACTIVE[skillId](acc, u, p) : acc;
  }, s);
  if (!canAct(afterActives, id)) return afterActives;
  return flurryAttacks(basicAttack(afterActives, id), id);
}

const endRound = (s) => triggerAll(decayBuffs(s), ROUND_END);

function playRound(s, round) {
  const start = addLog({ ...s, round }, { kind: 'round', text: `── 第 ${round} 回合 ──` });
  const order = [...living(start, 'hero'), ...living(start, 'enemy')]
    .sort((a, b) => b.spd - a.spd)
    .map((u) => u.id);
  const afterTurns = order.reduce((acc, id) => (canAct(acc, id) ? takeTurn(acc, id) : acc), start);
  return isOver(afterTurns) ? afterTurns : endRound(afterTurns);
}

const outcomeOf = (s) => {
  if (living(s, 'enemy').length === 0) return 'win';
  if (living(s, 'hero').length === 0) return 'lose';
  return 'timeout';
};

const OUTCOME_TEXT = { win: '勝利', lose: '全滅', timeout: `${RULES.maxRounds} 回合內沒打完，判定失敗` };

// units: [{ id, side, faction?, name, color, maxHp, hp, atk, def, spd, basicMult?, skills: { skillId: params } }]
export function simulateBattle(units, seed) {
  const initial = {
    rng: makeRng(seed),
    maxRounds: RULES.maxRounds,
    round: 0,
    log: [],
    units: units.map((u) => ({ ...u, buffs: {} })),
  };
  const prepared = triggerAll(addLog(initial, { kind: 'round', text: '── 開場 ──' }), PREP);

  const rounds = Array.from({ length: RULES.maxRounds }, (_, i) => i + 1);
  const final = rounds.reduce((acc, round) => (isOver(acc) ? acc : playRound(acc, round)), prepared);

  const outcome = outcomeOf(final);
  const ended = addLog(final, { kind: 'end', text: OUTCOME_TEXT[outcome] });
  return { outcome, rounds: ended.round, log: ended.log, units: ended.units };
}
