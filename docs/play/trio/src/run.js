// 單局流程：開局選三人、連戰、血量延續、每場打完三選一。抽的是「技能加成卡」，可以一直疊。run 物件不原地修改。
//
// 三選一的每個選項是 { cardId, quality }：
//   一般加成卡有品質（白綠藍紫金），品質越高加成的量越多。
//   質變卡（quality 'legend'，畫面上是金色）每個技能一張、只能拿一次，同一招先拿夠張數才會出現。
import { HEROES, SKILLS, ENEMIES, STAGES, RULES, QUALITIES, DEFAULT_TEAM } from './data.js';
import { makeRng } from './core.js';
import { simulateBattle } from './battle.js';

const heroDef = (id) => HEROES.find((h) => h.id === id);
const tidy = (v) => Math.round(v * 1000) / 1000; // 消掉 0.1 + 0.2 這類浮點誤差

// 卡片 id 是「技能:加成」，例如 edge:per；質變卡是「技能:legend」。這局的卡池只有上場角色的技能。
export const teamCards = (team) => team.flatMap((heroId) =>
  heroDef(heroId).skills.flatMap((skillId) => SKILLS[skillId].mods.map((mod) => `${skillId}:${mod.id}`)),
);

// 隊伍要剛好 teamSize 人、不重複、都在角色池裡。
export const isValidTeam = (team) =>
  Array.isArray(team) && team.length === RULES.teamSize && new Set(team).size === team.length && team.every((id) => heroDef(id));

export function parseCard(cardId) {
  const [skillId, modId] = cardId.split(':');
  const skill = SKILLS[skillId];
  return { skillId, skill, mod: skill.mods.find((m) => m.id === modId) };
}

const isLegend = (cardId) => Boolean(parseCard(cardId).mod.legend);

const baseRun = (seed, team) => ({
  seed,
  team,
  stage: 1,
  phase: 'battle', // battle | pick | cleared | failed
  heroes: team.map((id) => ({ id, hp: heroDef(id).maxHp })),
  upgrades: {}, // { 卡片 id: 疊了幾層 }
  offers: [],
  picks: [],
  lastOutcome: null,
});

export function newRun(seed, team = DEFAULT_TEAM) {
  if (!isValidTeam(team)) throw new Error(`隊伍不合法：${JSON.stringify(team)}`);
  return baseRun(seed, team);
}

export const stacksOf = (run, cardId) => run.upgrades[cardId] ?? 0;

// 把數值夾在加成自己的上下限內（沒寫就是不設限）。
const clamp = (mod, v) => tidy(Math.max(mod.min ?? -Infinity, Math.min(mod.max ?? Infinity, v)));

// 技能目前的參數＝基礎值＋各加成層數 × 每層增量，有上下限的夾在範圍內。
export function paramsOf(run, skillId) {
  const skill = SKILLS[skillId];
  return skill.mods.reduce((params, mod) => {
    const raw = skill.base[mod.param] + stacksOf(run, `${skillId}:${mod.id}`) * mod.add;
    return { ...params, [mod.param]: clamp(mod, raw) };
  }, skill.base);
}

// 這張卡再加 amount 份前後，該參數的數值（給卡片顯示「目前 → 疊加後」）。
export function previewCard(run, cardId, amount = 1) {
  const { skillId, mod } = parseCard(cardId);
  const before = paramsOf(run, skillId)[mod.param];
  return { before, after: clamp(mod, before + mod.add * amount) };
}

const isCapped = (run, cardId) => {
  const { before, after } = previewCard(run, cardId);
  return after === before;
};

// 某技能這局拿了幾張加成卡（不含質變卡）。拿滿 RULES.legendNeed 張，質變卡才會出現。
export const skillCards = (run, skillId) =>
  run.picks.filter((p) => p.quality !== 'legend' && parseCard(p.cardId).skillId === skillId).length;

export const hasLegend = (run, skillId) => stacksOf(run, `${skillId}:legend`) > 0;

function heroUnits(run) {
  return run.heroes.map((h) => {
    const def = heroDef(h.id);
    return {
      id: h.id, side: 'hero', faction: def.faction, name: def.name, role: def.role, color: def.color,
      maxHp: def.maxHp, hp: h.hp, atk: def.atk, def: def.def, spd: def.spd, basicMult: def.basicMult,
      skills: Object.fromEntries(def.skills.map((id) => [id, paramsOf(run, id)])),
      // 以下兩個只給畫面顯示用
      stacks: Object.fromEntries(def.skills.map((id) => [id, skillCards(run, id)])),
      legends: Object.fromEntries(def.skills.map((id) => [id, hasLegend(run, id)])),
    };
  });
}

function enemyUnits(stage) {
  const { enemies, scale } = STAGES[stage - 1];
  return enemies.map((key, i) => {
    const def = ENEMIES[key];
    const sameKind = enemies.filter((k) => k === key).length > 1;
    const suffix = sameKind ? 'ABC'[enemies.slice(0, i).filter((k) => k === key).length] : '';
    const maxHp = Math.round(def.maxHp * scale);
    return {
      id: `e${i}`, enemyType: key, side: 'enemy', name: `${def.name}${suffix}`, color: def.color,
      maxHp, hp: maxHp, atk: Math.round(def.atk * scale), def: def.def, spd: def.spd,
      skills: Object.fromEntries(def.skills.map((id) => [id, SKILLS[id].base])),
    };
  });
}

export const battleUnits = (run) => [...heroUnits(run), ...enemyUnits(run.stage)];

// 選角畫面用：隊伍還沒選滿也能看目前選了誰、第一場打誰。
export const previewUnits = (team) => battleUnits(baseRun(0, team));

export const fight = (run) => simulateBattle(battleUnits(run), run.seed + run.stage * 7919);

// 依權重抽品質；關卡越後面，精良與史詩的權重越高。
function rollQuality(rng, stage) {
  const weighted = QUALITIES.map((q) => ({ q, weight: q.weight + q.perStage * (stage - 1) }));
  const total = weighted.reduce((sum, x) => sum + x.weight, 0);
  const roll = rng() * total;
  const pick = weighted.reduce(
    (acc, x) => (acc.found ? acc : roll < acc.sum + x.weight ? { found: x.q, sum: 0 } : { found: null, sum: acc.sum + x.weight }),
    { found: null, sum: 0 },
  );
  return pick.found ?? QUALITIES[0];
}

// 高品質多出來的量如果被上限吃掉（例如機率只差一點就 100%），就降回剛好夠的品質。
function fitQuality(run, cardId, quality) {
  const reach = (q) => previewCard(run, cardId, q.mult).after;
  return QUALITIES.find((q) => reach(q) === reach(quality)) ?? quality;
}

// 加「%」的卡擲品質；加「數量」的卡用它固定的品質。
function qualityFor(run, cardId, rng) {
  const { mod } = parseCard(cardId);
  return mod.tier ?? fitQuality(run, cardId, rollQuality(rng, run.stage)).id;
}

// 抽三張不重複的卡。每一格先看有沒有機會出質變卡，否則抽一般加成卡並擲品質。
// 已經疊過的一般卡出現機率加倍，讓走到一半的路線接得下去。
function rollOffers(run) {
  const rng = makeRng(run.seed + run.stage * 104729 + run.picks.length * 613 + 17);
  const open = teamCards(run.team).filter((id) => !isCapped(run, id));
  const legendPool = open.filter((id) => isLegend(id) && skillCards(run, parseCard(id).skillId) >= RULES.legendNeed);
  const normalPool = open.filter((id) => !isLegend(id)).flatMap((id) => (stacksOf(run, id) > 0 ? [id, id] : [id]));

  const draw = (picked) => {
    const taken = picked.map((o) => o.cardId);
    const legends = legendPool.filter((id) => !taken.includes(id));
    const normals = normalPool.filter((id) => !taken.includes(id));
    if (picked.length === RULES.offerCount || (legends.length === 0 && normals.length === 0)) return picked;
    if (legends.length > 0 && (normals.length === 0 || rng() < RULES.legendChance)) {
      return draw([...picked, { cardId: legends[Math.floor(rng() * legends.length)], quality: 'legend' }]);
    }
    const cardId = normals[Math.floor(rng() * normals.length)];
    return draw([...picked, { cardId, quality: qualityFor(run, cardId, rng) }]);
  };
  return draw([]);
}

// 把戰鬥結果套回 run：輸了結束；贏了回血、進三選一（最後一關直接通關）。
export function afterBattle(run, result) {
  if (result.outcome !== 'win') return { ...run, phase: 'failed', lastOutcome: result.outcome };
  if (run.stage === STAGES.length) return { ...run, phase: 'cleared', lastOutcome: 'win' };

  const heroes = run.heroes.map((h) => {
    const maxHp = heroDef(h.id).maxHp;
    const left = result.units.find((u) => u.id === h.id).hp;
    return { ...h, hp: Math.min(maxHp, left + Math.round(maxHp * RULES.recoverRatio)) };
  });
  const recovered = { ...run, heroes, lastOutcome: 'win' };
  return { ...recovered, phase: 'pick', offers: rollOffers(recovered) };
}

// 這個選項拿了會加多少「份」加成：會擲品質的 % 卡依品質倍率，數量卡與質變卡固定 1 份。
export function amountOf(offer) {
  const { mod } = parseCard(offer.cardId);
  return mod.legend || mod.tier ? 1 : QUALITIES.find((q) => q.id === offer.quality).mult;
}

// 每場打完可以選 RULES.picksPerBattle 次；選完才進下一場。
export function applyPick(run, offer) {
  const picked = {
    ...run,
    upgrades: { ...run.upgrades, [offer.cardId]: stacksOf(run, offer.cardId) + amountOf(offer) },
    picks: [...run.picks, { stage: run.stage, ...offer, offers: run.offers }],
  };
  const doneThisStage = picked.picks.filter((p) => p.stage === run.stage).length;
  if (doneThisStage < RULES.picksPerBattle) return { ...picked, offers: rollOffers(picked) };
  return { ...picked, stage: run.stage + 1, phase: 'battle', offers: [] };
}
